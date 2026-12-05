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
import { paypalCapture, paypalCreateOrder, stripeCreateSession, stripeGetSession, verifyStripeSignature } from '../payments'
import { loginCustomer } from '../customerAuth'
import { body, cookieHeader, CART_COOKIE, currentCustomer, fail, findCart, isEmail, json, safeEqual, str } from './util'
import { quoteForCart, type CheckoutState } from './cart'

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

/** Payment received: once only, and only when the amount and currency match the order. */
export async function confirmPaid(
  payload: Payload,
  orderId: ID,
  p: { method: 'stripe' | 'paypal'; reference: string; amount: number; currency: string },
) {
  const order = (await payload.findByID({ collection: 'orders', id: orderId, depth: 0, overrideAccess: true }).catch(() => null)) as unknown as Doc | null
  if (!order) return { ok: false, reason: 'Order not found' }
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
  const transaction = await payload.create({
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
      transactions: [...((order.transactions as unknown[]) || []).map(idOf), transaction.id],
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
    const available = Object.entries(pub.payments).filter(([, v]) => v).map(([k]) => k)
    const paymentMethod = total === 0 ? 'free' : method
    if (paymentMethod !== 'free' && !available.includes(paymentMethod)) return fail('Please choose how you would like to pay.')
    if (paymentMethod === 'paypal' && !['EUR', 'USD', 'GBP', 'CAD', 'AUD', 'NZD', 'CHF', 'SEK', 'NOK', 'DKK', 'PLN', 'CZK', 'HUF', 'JPY', 'SGD', 'HKD', 'MXN', 'BRL'].includes(quote.currency.code))
      return fail('PayPal does not accept this currency. Please choose another currency or way to pay.')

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

    const status = paymentMethod === 'free' || paymentMethod === 'cod' ? 'processing' : paymentMethod === 'bank' ? 'on_hold' : 'pending'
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
        paymentStatus: paymentMethod === 'free' ? 'paid' : 'unpaid',
        paidAt: paymentMethod === 'free' ? new Date().toISOString() : undefined,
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

    if (paymentMethod === 'stripe' || paymentMethod === 'paypal') {
      await payload.update({ collection: 'carts', id: cart.id as number, data: { order: order.id, checkout: state } as never, overrideAccess: true })
      try {
        if (paymentMethod === 'stripe') {
          const session = await stripeCreateSession(settings, {
            orderId: order.id as ID,
            orderNumber: String(order.orderNumber),
            amount: total,
            currency: quote.currency.code,
            email,
            successUrl: `${site}/api/store/payments/stripe/return?order=${order.id}&key=${key}&session={CHECKOUT_SESSION_ID}`,
            cancelUrl: `${site}/checkout?cancelled=1`,
          })
          await payload.update({ collection: 'orders', id: order.id as ID, data: { paymentSession: session.id }, overrideAccess: true, context: { orderEffects: true } })
          return Response.json({ redirect: session.url, orderId: order.id }, { headers })
        }
        const pp = await paypalCreateOrder(settings, {
          orderId: order.id as ID,
          orderNumber: String(order.orderNumber),
          amount: total,
          currency: quote.currency.code,
          decimals: quote.currency.decimals,
          returnUrl: `${site}/api/store/payments/paypal/return?order=${order.id}&key=${key}`,
          cancelUrl: `${site}/checkout?cancelled=1`,
        })
        await payload.update({ collection: 'orders', id: order.id as ID, data: { paymentSession: pp.id }, overrideAccess: true, context: { orderEffects: true } })
        return Response.json({ redirect: pp.url, orderId: order.id }, { headers })
      } catch (err) {
        payload.logger.error({ err }, 'Payment could not be started')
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

/** GET /api/store/payments/stripe/return — Stripe sends the customer back here. */
const stripeReturn: Endpoint = {
  path: '/store/payments/stripe/return',
  method: 'get',
  handler: async (req) => {
    const off = await storeOff(req)
    if (off) return off
    const found = await orderForReturn(req)
    if (!found) return redirect('/checkout?error=order')
    const { order, key, url } = found
    const sessionId = url.searchParams.get('session') || ''
    if (sessionId && sessionId === order.paymentSession) {
      try {
        const s = await getStoreSettings(req.payload)
        const session = await stripeGetSession(s, sessionId)
        if (session.paid && session.orderId === String(order.id)) {
          await confirmPaid(req.payload, order.id as ID, { method: 'stripe', reference: session.paymentIntent, amount: session.amount, currency: session.currency })
        }
      } catch (err) {
        req.payload.logger.error({ err }, 'Could not check the Stripe payment')
      }
    }
    return redirect(`/order/${order.id}?key=${key}`, true)
  },
}

/** POST /api/store/payments/stripe/webhook — Stripe tells the site a payment went through. */
const stripeWebhook: Endpoint = {
  // up-security: called by Stripe; every request must carry a valid Stripe-Signature (HMAC with the webhook secret).
  path: '/store/payments/stripe/webhook',
  method: 'post',
  handler: async (req) => {
    const off = await storeOff(req)
    if (off) return off
    const s = await getStoreSettings(req.payload)
    const secret = s.stripeWebhookSecret?.trim() || ''
    const text = await (req as unknown as Request).text()
    if (!secret || !verifyStripeSignature(text, req.headers.get('stripe-signature'), secret)) {
      return Response.json({ error: 'Invalid signature' }, { status: 401 })
    }
    let event: Doc
    try {
      event = JSON.parse(text)
    } catch {
      return Response.json({ error: 'Bad request' }, { status: 400 })
    }
    if (event.type === 'checkout.session.completed' || event.type === 'checkout.session.async_payment_succeeded') {
      const session = ((event.data as unknown as Doc)?.object || {}) as unknown as Doc
      const orderId = Number((session.metadata as unknown as Doc | undefined)?.orderId || session.client_reference_id)
      if (orderId && session.payment_status === 'paid') {
        const order = (await req.payload.findByID({ collection: 'orders', id: orderId, depth: 0, overrideAccess: true, showHiddenFields: true }).catch(() => null)) as unknown as Doc | null
        if (order && order.paymentSession === session.id) {
          await confirmPaid(req.payload, orderId, {
            method: 'stripe',
            reference: String(session.payment_intent || session.id),
            amount: Number(session.amount_total || 0),
            currency: String(session.currency || ''),
          })
        }
      }
    }
    return Response.json({ received: true })
  },
}

/** GET /api/store/payments/paypal/return — PayPal sends the customer back here after approving. */
const paypalReturn: Endpoint = {
  path: '/store/payments/paypal/return',
  method: 'get',
  handler: async (req) => {
    const off = await storeOff(req)
    if (off) return off
    const found = await orderForReturn(req)
    if (!found) return redirect('/checkout?error=order')
    const { order, key, url } = found
    const token = url.searchParams.get('token') || ''
    if (token && token === order.paymentSession && order.paymentStatus === 'unpaid') {
      try {
        const s = await getStoreSettings(req.payload)
        const decimals = (await import('../engine/money')).currencyInfo(String(order.currency)).decimals
        const cap = await paypalCapture(s, token, decimals)
        if (cap.completed && cap.orderId === String(order.id)) {
          await confirmPaid(req.payload, order.id as ID, { method: 'paypal', reference: cap.captureId, amount: cap.amount, currency: cap.currency })
        }
      } catch (err) {
        req.payload.logger.error({ err }, 'Could not capture the PayPal payment')
        return redirect('/checkout?error=paypal')
      }
    }
    return redirect(`/order/${order.id}?key=${key}`, true)
  },
}

export const checkoutEndpoints: Endpoint[] = [checkout, stripeReturn, stripeWebhook, paypalReturn]
export { json }
