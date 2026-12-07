import type { Endpoint, Payload, PayloadRequest } from 'payload'

import { getServerSideURL } from '@/utilities/getURL'
import { checkTurnstile } from '@/security/turnstile'
import { storeOff } from '../enabled'
import { clientIp, rateLimit, tooMany } from '../access'
import { COUNTRY_CODES } from '../fields'
import { getStoreSettings, publicStoreSettings } from '../settings'
import { assignInvoiceNumber } from '../orders'
import { sendOrderConfirmation } from '../orderEmail'
import { sendStoreEmail } from '../email/send'
import { paymentConnector, paymentContext, paymentOptions, type ConfirmedPayment, type PaymentOrder } from '../payments'
import { currencyInfo } from '../engine/money'
import { loginCustomer } from '../customerAuth'
import { body, cookieHeader, CART_COOKIE, currentCustomer, fail, findCart, isEmail, json, safeEqual, str } from './util'
import { cartItems, quoteForCart, type CheckoutState } from './cart'

type Doc = Record<string, unknown>
type ID = number | string

const idOf = (v: unknown): ID => (v && typeof v === 'object' ? (v as { id: ID }).id : (v as ID))

function address(v: unknown, required: boolean): { value?: Doc; error?: string } {
  const a = (v && typeof v === 'object' ? v : {}) as unknown as Doc
  const value = {
    firstName: str(a.firstName, 80),
    lastName: str(a.lastName, 80),
    company: str(a.company, 120),
    addressLine1: str(a.addressLine1, 160),
    addressLine2: str(a.addressLine2, 160),
    city: str(a.city, 100),
    state: str(a.state, 80),
    postalCode: str(a.postalCode, 20),
    country: str(a.country, 2).toUpperCase(),
    phone: str(a.phone, 40),
  }
  if (!required) return { value }
  if (!value.firstName || !value.lastName) return { error: 'Please enter your first and last name.' }
  if (!value.addressLine1 || !value.city) return { error: 'Please enter your street address and town or city.' }
  if (!COUNTRY_CODES.has(value.country)) return { error: 'Please choose your country.' }
  return { value }
}

const toLocation = (a?: Doc) => (a?.country ? { country: String(a.country), region: String(a.state || ''), postcode: String(a.postalCode || '') } : null)

/** What a payment connector is told about an order. */
export function paymentOrder(order: Doc, email?: string): PaymentOrder {
  const cur = currencyInfo(String(order.currency))
  return {
    id: String(order.id),
    number: String(order.orderNumber || order.id),
    amount: Number(order.amount || 0),
    currency: cur.code,
    decimals: cur.decimals,
    email: String(email || order.customerEmail || ''),
    customerName: String(order.customerName || '') || undefined,
  }
}

/** Payment received: once only, and only when the amount and currency match the order. */
export async function confirmPaid(
  payload: Payload,
  orderId: ID,
  p: { method: string; reference: string; amount: number; currency: string; saved?: ConfirmedPayment['saved']; session?: string },
) {
  const order = (await payload.findByID({ collection: 'orders', id: orderId, depth: 0, overrideAccess: true, showHiddenFields: true }).catch(() => null)) as unknown as Doc | null
  if (!order) return { ok: false, reason: 'Order not found' }
  // A payment for an older attempt at the same basket (the customer went back and started again).
  if (p.session && order.paymentSession && p.session !== order.paymentSession) return { ok: false, reason: 'Old payment session' }
  if (p.method !== order.paymentMethod) return { ok: false, reason: 'Different way to pay' }
  if (order.paymentStatus === 'paid' || order.paymentStatus === 'partially_refunded' || order.paymentStatus === 'refunded') return { ok: true, order }
  if (p.amount !== Number(order.amount) || p.currency.toUpperCase() !== String(order.currency).toUpperCase()) {
    payload.logger.error({ orderId, expected: order.amount, got: p.amount }, 'Payment amount does not match the order')
    await payload.update({
      collection: 'orders',
      id: orderId,
      overrideAccess: true,
      data: { status: 'on_hold', notes: [...((order.notes as unknown as Doc[]) || []), { note: `Payment ${p.reference} for ${p.amount} ${p.currency} does not match the order total. Please check it.`, customerVisible: false }] } as never,
    })
    return { ok: false, reason: 'Amount mismatch' }
  }
  // Nothing taken (a free trial: the payment method was only saved): no transaction.
  const transaction = p.amount === 0 ? null : await payload.create({
    collection: 'transactions',
    overrideAccess: true,
    data: {
      status: 'succeeded',
      paymentMethod: p.method,
      kind: 'payment',
      reference: p.reference,
      amount: p.amount,
      currency: p.currency.toUpperCase(),
      customer: order.customer ? idOf(order.customer) : undefined,
      customerEmail: order.customerEmail,
      order: order.id,
      items: ((order.items as unknown as Doc[]) || []).map((i) => ({ product: i.product, variant: i.variant, quantity: i.quantity })),
    } as never,
  })
  const updated = (await payload.update({
    collection: 'orders',
    id: orderId,
    overrideAccess: true,
    data: {
      status: 'processing',
      paymentStatus: 'paid',
      paidAt: new Date().toISOString(),
      paymentReference: p.reference,
      ...(p.saved?.methodRef ? { savedPaymentMethod: p.saved } : {}),
      transactions: [...((order.transactions as unknown[]) || []).map(idOf), ...(transaction ? [transaction.id] : [])],
    } as never,
    context: { silent: true },
  })) as unknown as Doc
  if (order.abandonedCart) {
    await payload.update({ collection: 'carts', id: idOf(order.abandonedCart), data: { purchasedAt: new Date().toISOString() } as never, overrideAccess: true }).catch(() => null)
  }
  await sendOrderConfirmation(payload, updated)
  return { ok: true, order: updated }
}

/** POST /api/store/checkout — places the order and starts the payment. */
const checkout: Endpoint = {
  // up-security: public by design (guest checkout); honeypot, Turnstile, rate limits, server-side prices and validation.
  path: '/store/checkout',
  method: 'post',
  handler: async (req) => {
    const off = await storeOff(req)
    if (off) return off
    if (!rateLimit(`checkout:${clientIp(req)}`, 10, 60_000)) return tooMany()
    const data = await body(req)
    // Honeypot: a field people never see. Bots fill it in.
    if (str(data.website, 100)) return fail('Something went wrong. Please try again.')
    try {
      await checkTurnstile(req)
    } catch (err) {
      return fail(err instanceof Error ? err.message : 'The spam check failed.')
    }

    const payload = req.payload
    const settings = await getStoreSettings(payload)
    const pub = publicStoreSettings(settings)
    let customer = await currentCustomer(req)
    const email = String(customer?.email || str(data.email, 254)).toLowerCase()
    if (!isEmail(email)) return fail('Please enter a valid email address.')

    const createAccount = !customer && data.createAccount === true && pub.allowRegistration
    if (!customer && !pub.guestCheckout && !createAccount) return fail('Please log in or create an account to order.')
    const password = typeof data.password === 'string' ? data.password : ''
    if (createAccount && (password.length < 8 || password.length > 200)) return fail('Please choose a password of at least 8 characters.')

    const { cart } = await findCart(req, customer)
    if (!cart || !((cart.items as unknown[]) || []).length) return fail('Your basket is empty.')

    const billing = address(data.billingAddress, true)
    if (billing.error) return fail(billing.error)
    const shipToDifferent = data.shipToDifferent === true
    const shipping = shipToDifferent ? address(data.shippingAddress, true) : billing
    if (shipping.error) return fail(shipping.error)

    if (settings.termsPage && data.acceptTerms !== true) return fail('Please accept the terms and conditions.')

    const method = String(data.paymentMethod || '')
    const state: CheckoutState = {
      ...((cart.checkout as CheckoutState) || {}),
      shippingAddress: toLocation(shipping.value) || undefined,
      billingAddress: toLocation(billing.value) || undefined,
      shippingRateId: str(data.shippingRateId, 80) || (cart.checkout as CheckoutState)?.shippingRateId,
      paymentMethod: method,
      email,
    }
    const quote = await quoteForCart(req, { ...cart, checkout: state }, customer)
    if (!quote.lines.length) return fail('Your basket is empty.')
    if (quote.errors.length) return fail(quote.errors[0])
    if (quote.shippingRequired && !quote.shipping) return fail('Please choose a delivery option.')

    const total = quote.totals.total
    const options = await paymentOptions(paymentContext(payload, settings, req))
    // Subscriptions: an account to manage them, and a way to pay that can renew.
    const subscribing = quote.lines.some((l) => l.plan)
    if (subscribing && !customer && !createAccount) {
      return fail(pub.allowRegistration ? 'Please create an account (or log in) to subscribe: you manage your subscription there.' : 'Please log in to subscribe.')
    }
    if (subscribing && method && !options.recurring.includes(method) && !options.manual.includes(method)) {
      return fail(`${options.payments[method] || 'This way to pay'} cannot be used for subscriptions. Please choose another.`)
    }
    // Nothing to pay today (a free trial) still needs a way to pay the renewals.
    const paymentMethod = total === 0 && !subscribing ? 'free' : method
    const connector = paymentMethod === 'free' ? undefined : paymentConnector(paymentMethod)
    if (paymentMethod !== 'free' && (!connector || !options.payments[paymentMethod])) return fail('Please choose how you would like to pay.')
    if (options.currencies[paymentMethod] && !options.currencies[paymentMethod].includes(quote.currency.code))
      return fail(`${options.payments[paymentMethod]} does not accept this currency. Please choose another currency or way to pay.`)
    if (connector && !connector.offline && !connector.start) return fail('Please choose how you would like to pay.')

    // A previous unpaid attempt for this basket is cancelled (gift card balance and points go back).
    if (cart.order) {
      const previous = (await payload.findByID({ collection: 'orders', id: idOf(cart.order), depth: 0, overrideAccess: true }).catch(() => null)) as unknown as Doc | null
      if (previous && previous.paymentStatus === 'unpaid' && previous.status === 'pending') {
        await payload.update({ collection: 'orders', id: previous.id as ID, data: { status: 'cancelled' }, overrideAccess: true, context: { silent: true } })
      }
    }

    // New account
    let setCookie: string | undefined
    if (createAccount) {
      const exists = await payload.count({ collection: 'customers', where: { email: { equals: email } }, overrideAccess: true })
      if (exists.totalDocs) return fail('There is already an account with this email. Please log in.')
      customer = (await payload.create({
        collection: 'customers',
        overrideAccess: true,
        data: { email, password, name: `${billing.value!.firstName} ${billing.value!.lastName}`.trim(), phone: String(billing.value!.phone || '') } as never,
      })) as unknown as Doc
      // Logged in with the customer's own cookie: an admin logged in in this browser stays logged in.
      setCookie = (await loginCustomer(payload, email, password)).cookie
      await sendStoreEmail(payload, 'account_created', { to: email, vars: { customer_name: String(customer.name || '') } })
      if (settings.rewardsEnabled && settings.signupPoints) {
        await payload.create({ collection: 'reward-transactions', overrideAccess: true, data: { customer: customer.id as number, points: settings.signupPoints, reason: 'Welcome points' } })
      }
    }

    // Take the gift card balances now, so they cannot be spent twice.
    for (const g of quote.giftCards) {
      const card = (await payload.findByID({ collection: 'gift-cards', id: g.id, depth: 0, overrideAccess: true }).catch(() => null)) as unknown as Doc | null
      const usedBase = Math.round(((g.amount / 10 ** quote.currency.decimals) / quote.rate) * 100) / 100
      if (!card || Number(card.balance || 0) + 0.005 < usedBase) return fail('A gift card balance changed. Please check your basket again.')
      await payload.update({ collection: 'gift-cards', id: g.id, overrideAccess: true, data: {
          balance: Math.round((Number(card.balance) - usedBase) * 100) / 100,
          usage: [...((card.usage as unknown[]) || []), { note: `Checkout (${email})`, amount: -usedBase, date: new Date().toISOString() }].slice(-200),
        } as never,
      })
    }

    const status = paymentMethod === 'free' || (total === 0 && connector?.offline) ? 'processing' : connector?.offline ? connector.offline.status : 'pending'
    const order = (await payload.create({
      collection: 'orders',
      overrideAccess: true,
      data: {
        status,
        createdVia: 'checkout',
        customer: customer ? (customer.id as number) : undefined,
        customerEmail: email,
        customerName: `${billing.value!.firstName} ${billing.value!.lastName}`.trim(),
        customerPhone: String(billing.value!.phone || ''),
        billingAddress: billing.value,
        shippingAddress: quote.shippingRequired ? shipping.value : undefined,
        shippingMethod: quote.shipping
          ? { id: quote.shipping.id, title: quote.shipping.title, type: quote.shipping.type, pickupAddress: quote.shipping.pickupAddress || undefined }
          : undefined,
        items: quote.lines.map((l) => ({
          product: l.productId,
          variant: l.variantId || undefined,
          title: l.variantTitle ? `${l.title} – ${l.variantTitle}` : l.title,
          sku: l.sku || undefined,
          quantity: l.quantity,
          unitPrice: l.unitPrice,
          discount: l.discount,
          tax: l.tax,
          total: l.total - l.discount,
          options: l.options.map((o) => ({ label: o.label, value: /^\d+:[a-f0-9]{48}$/.test(o.value) ? `File #${o.value.split(':')[0]}` : o.value, extraPrice: o.extraPrice })),
          taxClass: l.taxClass,
          shippable: l.shippable,
          plan: l.plan || undefined,
          chosenOptions: l.plan ? cartItems(cart).find((c) => c.id === l.id)?.options || [] : undefined,
        })),
        coupons: quote.coupons.map((c) => ({ code: c.code, amount: c.amount, coupon: c.id })),
        giftCards: quote.giftCards.map((g) => ({ code: g.code, amount: g.amount, card: g.id })),
        taxLines: quote.totals.taxLines.map((t) => ({ name: t.name, rate: t.rate, amount: t.amount })),
        subtotal: quote.totals.subtotal,
        discountTotal: quote.totals.discount,
        shippingTotal: quote.totals.shipping,
        shippingTax: quote.totals.shippingTax,
        taxTotal: quote.totals.tax,
        feeTotal: quote.totals.fees,
        giftCardTotal: quote.totals.giftCard,
        pointsTotal: quote.totals.points,
        amount: total,
        currency: quote.currency.code,
        exchangeRate: quote.rate,
        pricesIncludeTax: quote.pricesIncludeTax,
        paymentMethod,
        paymentStatus: paymentMethod === 'free' || (total === 0 && connector?.offline) ? 'paid' : 'unpaid',
        paidAt: paymentMethod === 'free' || (total === 0 && connector?.offline) ? new Date().toISOString() : undefined,
        customerNote: pub.orderNotes ? str(data.customerNote, 2000) : undefined,
        pointsUsed: quote.pointsUsed,
        pointsEarned: customer ? quote.pointsEarned : 0,
        abandonedCart: cart.id as number,
        invoiceNumber: await assignInvoiceNumber(payload),
        invoiceDate: new Date().toISOString(),
      } as never,
    })) as unknown as Doc

    if (customer && quote.pointsUsed > 0) {
      await payload.create({ collection: 'reward-transactions', overrideAccess: true, data: { customer: customer.id as number, points: -quote.pointsUsed, reason: `Spent on order ${order.orderNumber}`, order: order.id as number } })
    }
    // Save the addresses for next time.
    if (customer && data.saveAddress === true) {
      const has = await payload.count({ collection: 'addresses', where: { customer: { equals: customer.id } }, overrideAccess: true })
      if (has.totalDocs < 10) await payload.create({ collection: 'addresses', overrideAccess: true, data: { ...billing.value, customer: customer.id } as never }).catch(() => null)
    }

    const full = (await payload.findByID({ collection: 'orders', id: order.id as ID, depth: 0, overrideAccess: true, showHiddenFields: true })) as unknown as Doc
    const key = String(full.accessToken)
    const site = getServerSideURL()
    const orderUrl = `/order/${order.id}?key=${encodeURIComponent(key)}`
    const clearCart = cookieHeader(CART_COOKIE, '', 0)
    const headers = new Headers({ 'Cache-Control': 'no-store' })
    if (setCookie) headers.append('Set-Cookie', setCookie)

    if (connector && !connector.offline && connector.start) {
      await payload.update({ collection: 'carts', id: cart.id as number, data: { order: order.id, checkout: state } as never, overrideAccess: true })
      try {
        const started = await connector.start(paymentContext(payload, settings, req), paymentOrder(order, email), {
          returnUrl: `${site}/api/store/payments/${connector.id}/return?order=${order.id}&key=${key}`,
          cancelUrl: `${site}/checkout?cancelled=1`,
          saveForRenewals: subscribing && Boolean(connector.recurring),
        })
        if (!started?.redirect || !/^https:\/\//.test(started.redirect)) throw new Error('The payment provider gave no payment page.')
        await payload.update({ collection: 'orders', id: order.id as ID, data: { paymentSession: started.session }, overrideAccess: true, context: { orderEffects: true } })
        return Response.json({ redirect: started.redirect, orderId: order.id }, { headers })
      } catch (err) {
        payload.logger.error({ err, connector: connector.id }, 'Payment could not be started')
        await payload.update({ collection: 'orders', id: order.id as ID, data: { status: 'failed' }, overrideAccess: true, context: { silent: true } })
        return fail('The payment could not be started. Please try again or choose another way to pay.', 502)
      }
    }

    // Bank transfer, cash on delivery or nothing to pay: the order is placed now.
    await payload.update({ collection: 'carts', id: cart.id as number, data: { order: order.id, purchasedAt: new Date().toISOString() } as never, overrideAccess: true })
    await sendOrderConfirmation(payload, full)
    headers.append('Set-Cookie', clearCart)
    return Response.json({ redirect: orderUrl, orderId: order.id }, { headers })
  },
}

async function orderForReturn(req: PayloadRequest) {
  const url = new URL(req.url || '', 'http://localhost')
  const orderId = Number(url.searchParams.get('order'))
  const key = url.searchParams.get('key') || ''
  if (!orderId || !/^[a-f0-9]{48}$/.test(key)) return null
  const order = (await req.payload.findByID({ collection: 'orders', id: orderId, depth: 0, overrideAccess: true, showHiddenFields: true }).catch(() => null)) as unknown as Doc | null
  if (!order || !safeEqual(String(order.accessToken || ''), key)) return null
  return { order, key, url }
}

const redirect = (to: string, clearCart = false) => {
  const headers = new Headers({ Location: to, 'Cache-Control': 'no-store' })
  if (clearCart) headers.append('Set-Cookie', cookieHeader(CART_COOKIE, '', 0))
  return new Response(null, { status: 303, headers })
}

/** GET /api/store/payments/<connector>/return — the payment provider sends the customer back here. */
const paymentReturn: Endpoint = {
  path: '/store/payments/:connector/return',
  method: 'get',
  handler: async (req) => {
    const off = await storeOff(req)
    if (off) return off
    const connector = paymentConnector(req.routeParams?.connector)
    const found = await orderForReturn(req)
    if (!found || !connector) return redirect('/checkout?error=order')
    const { order, key, url } = found
    if (connector.confirmReturn && order.paymentMethod === connector.id && order.paymentStatus === 'unpaid' && order.paymentSession) {
      try {
        const s = await getStoreSettings(req.payload)
        const paid = await connector.confirmReturn(paymentContext(req.payload, s, req), {
          session: String(order.paymentSession),
          params: url.searchParams,
          order: paymentOrder(order),
        })
        if (paid && paid.orderId === String(order.id)) {
          await confirmPaid(req.payload, order.id as ID, { ...paid, method: connector.id, session: String(order.paymentSession) })
        }
      } catch (err) {
        req.payload.logger.error({ err, connector: connector.id }, 'Could not check the payment')
        return redirect(`/checkout?error=${encodeURIComponent(connector.id)}`)
      }
    }
    return redirect(`/order/${order.id}?key=${key}`, true)
  },
}

/** POST /api/store/payments/<connector>/webhook — the payment provider tells the site a payment went through. */
const paymentWebhook: Endpoint = {
  // up-security: called by the payment provider; each connector verifies the request's signature first and the handler returns 401 when it fails.
  path: '/store/payments/:connector/webhook',
  method: 'post',
  handler: async (req) => {
    const off = await storeOff(req)
    if (off) return off
    const connector = paymentConnector(req.routeParams?.connector)
    if (!connector?.webhook) return Response.json({ error: 'Not found' }, { status: 404 })
    if (!rateLimit(`webhook:${connector.id}:${clientIp(req)}`, 300, 60_000)) return tooMany()
    const text = await (req as unknown as Request).text()
    if (text.length > 1_000_000) return Response.json({ error: 'Too large' }, { status: 413 })
    const s = await getStoreSettings(req.payload)
    let result: ConfirmedPayment[] | 'invalid'
    try {
      result = await connector.webhook(paymentContext(req.payload, s, req), { body: text, headers: req.headers })
    } catch (err) {
      req.payload.logger.error({ err, connector: connector.id }, 'Payment webhook failed')
      return Response.json({ error: 'Webhook failed' }, { status: 500 })
    }
    if (result === 'invalid') return Response.json({ error: 'Invalid signature' }, { status: 401 })
    for (const paid of result) {
      const orderId = Number(paid.orderId)
      if (!orderId) continue
      await confirmPaid(req.payload, orderId, { ...paid, method: connector.id })
    }
    return Response.json({ received: true })
  },
}

export const checkoutEndpoints: Endpoint[] = [checkout, paymentReturn, paymentWebhook]
export { json }
