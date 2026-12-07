import crypto from 'crypto'
import type { Endpoint, PayloadRequest } from 'payload'

import { storeOff } from '../enabled'
import { clientIp, rateLimit, tooMany } from '../access'
import { buildQuote, type Quote } from '../quote'
import { browserStoreSettings, paymentConnector } from '../payments'
import { parsePlan, planKey } from '../subscriptions/plans'
import { getStoreSettings, publicStoreSettings, storeCurrencies } from '../settings'
import { COUNTRY_CODES } from '../fields'
import { body, createCart, currentCustomer, fail, findCart, id, isEmail, json, num, str } from './util'

type Doc = Record<string, unknown>

export type CheckoutState = {
  currency?: string
  couponCodes?: string[]
  giftCardCodes?: string[]
  pointsToUse?: number
  shippingAddress?: { country?: string; region?: string; postcode?: string }
  billingAddress?: { country?: string; region?: string; postcode?: string }
  shippingRateId?: string
  paymentMethod?: string
  email?: string
}

const idOf = (v: unknown) => (v && typeof v === 'object' ? (v as { id: number | string }).id : (v as number | string))

export function cartItems(cart: Doc | null) {
  return ((cart?.items as unknown as Doc[]) || []).map((i) => ({
    id: String(i.itemId || i.id),
    product: idOf(i.product),
    variant: i.variant ? idOf(i.variant) : null,
    quantity: Number(i.quantity || 1),
    options: (Array.isArray(i.options) ? i.options : []) as { id: string; value: string }[],
    plan: typeof i.plan === 'string' && i.plan ? i.plan : null,
  }))
}

export async function quoteForCart(req: PayloadRequest, cart: Doc | null, customer: Doc | null): Promise<Quote> {
  const state = ((cart?.checkout as CheckoutState) || {}) as CheckoutState
  return buildQuote(req.payload, {
    items: cartItems(cart),
    currency: state.currency || (cart?.currency as string) || null,
    customer,
    email: (customer?.email as string) || state.email || (cart?.customerEmail as string) || null,
    shippingAddress: state.shippingAddress?.country ? state.shippingAddress : null,
    billingAddress: state.billingAddress?.country ? state.billingAddress : null,
    shippingRateId: state.shippingRateId || null,
    couponCodes: state.couponCodes || [],
    giftCardCodes: state.giftCardCodes || [],
    pointsToUse: customer ? state.pointsToUse || 0 : 0,
    paymentMethod: state.paymentMethod || null,
    req,
  })
}

/** What the browser gets back: the basket, its prices and the shop's public settings. */
async function respond(req: PayloadRequest, cart: Doc | null, customer: Doc | null, setCookie?: string, extra: Doc = {}) {
  const quote = await quoteForCart(req, cart, customer)
  if (cart && (cart.subtotal !== quote.totals.subtotal || cart.currency !== quote.currency.code)) {
    await req.payload
      .update({ collection: 'carts', id: cart.id as number, data: { subtotal: quote.totals.subtotal, currency: quote.currency.code } as never, overrideAccess: true, depth: 0 })
      .catch(() => null)
  }
  const settings = await browserStoreSettings(req.payload, await getStoreSettings(req.payload), req)
  return json(
    {
      cart: cart ? { id: cart.id, items: cartItems(cart), checkout: cart.checkout || {} } : null,
      quote,
      settings,
      customer: customer ? { id: customer.id, email: customer.email, name: customer.name, rewardPoints: customer.rewardPoints || 0 } : null,
      ...extra,
    },
    setCookie ? { headers: { 'Set-Cookie': setCookie } } : {},
  )
}

const limited = (req: PayloadRequest, what: string, max = 60) => !rateLimit(`${what}:${clientIp(req)}`, max, 60_000)

/** GET /api/store/cart */
const getCart: Endpoint = {
  path: '/store/cart',
  method: 'get',
  handler: async (req) => {
    const off = await storeOff(req)
    if (off) return off
    if (limited(req, 'cart-read', 240)) return tooMany()
    const customer = await currentCustomer(req)
    const { cart, setCookie } = await findCart(req, customer)
    return respond(req, cart, customer, setCookie)
  },
}

/** Checks a file option: the visitor must send the upload's id and secret token from /api/store/upload. */
async function validFile(req: PayloadRequest, value: string) {
  const m = /^(\d{1,12}):([a-f0-9]{48})$/.exec(value)
  if (!m) return false
  const doc = (await req.payload.findByID({ collection: 'customer-uploads', id: Number(m[1]), depth: 0, overrideAccess: true, showHiddenFields: true }).catch(() => null)) as unknown as Doc | null
  return Boolean(doc && doc.token === m[2])
}

/** POST /api/store/cart/add { product, variant?, quantity, options? } — anyone can add to their own basket. */
const addItem: Endpoint = {
  // up-security: public by design (a visitor's own basket, identified by its secret cookie); rate limited, prices from the server.
  path: '/store/cart/add',
  method: 'post',
  handler: async (req) => {
    const off = await storeOff(req)
    if (off) return off
    if (limited(req, 'cart-write')) return tooMany()
    const data = await body(req)
    const product = id(data.product)
    if (!product) return fail('Please choose a product.')
    const variant = data.variant ? id(data.variant) : null
    const quantity = Math.floor(num(data.quantity) || 1)
    if (!(quantity >= 1 && quantity <= 9999)) return fail('Please choose a valid quantity.')
    const options = (Array.isArray(data.options) ? data.options : [])
      .slice(0, 30)
      .map((o) => ({ id: str((o as unknown as Doc)?.id, 40), value: str((o as unknown as Doc)?.value, 1000) }))
      .filter((o) => o.id && o.value)

    const plan = parsePlan(data.plan) ? planKey(parsePlan(data.plan)!) : null
    const p = (await req.payload.findByID({ collection: 'products', id: product, depth: 0, overrideAccess: true }).catch(() => null)) as unknown as Doc | null
    if (!p || p._status !== 'published') return fail('This product is not available.', 404)
    for (const def of (p.customOptions as unknown as Doc[]) || []) {
      if (def.type !== 'file') continue
      const chosen = options.find((o) => o.id === String(def.id))
      if (chosen && !(await validFile(req, chosen.value))) return fail(`Please upload the file for "${def.label}" again.`)
    }

    const customer = await currentCustomer(req)
    let { cart, setCookie } = await findCart(req, customer)
    if (!cart) ({ cart, setCookie } = await createCart(req, customer, publicStoreSettings(await getStoreSettings(req.payload)).baseCurrency))
    const items = ((cart!.items as unknown as Doc[]) || []).map((i) => ({ ...i }))
    const key = JSON.stringify(options)
    const same = items.find(
      (i) =>
        String(idOf(i.product)) === String(product) &&
        String(i.variant ? idOf(i.variant) : '') === String(variant || '') &&
        JSON.stringify(i.options || []) === key &&
        String(i.plan || '') === String(plan || ''),
    )
    if (same) same.quantity = Math.min(9999, Number(same.quantity || 0) + quantity)
    else items.push({ itemId: crypto.randomUUID(), product, variant: variant || undefined, quantity, options, plan: plan || undefined })
    if (items.length > 100) return fail('Your basket is full.')

    // Check before saving, so the basket never holds something that cannot be bought.
    const test = await quoteForCart(req, { ...cart!, items }, customer)
    const line = test.lines.find((l) => String(l.productId) === String(product) && String(l.variantId || '') === String(variant || ''))
    if (!line) return fail(test.errors[0] || 'This product cannot be added.')
    if (line.error) return fail(line.error)

    cart = (await req.payload.update({ collection: 'carts', id: cart!.id as number, data: { items } as never, overrideAccess: true, depth: 0 })) as unknown as Doc
    return respond(req, cart, customer, setCookie, { added: { title: line.title, quantity } })
  },
}

/** POST /api/store/cart/item { itemId, quantity, plan? } — 0 removes it; plan switches between one-off ('') and a subscription schedule. */
const updateItem: Endpoint = {
  // up-security: public by design (only the visitor's own basket from its secret cookie); rate limited.
  path: '/store/cart/item',
  method: 'post',
  handler: async (req) => {
    const off = await storeOff(req)
    if (off) return off
    if (limited(req, 'cart-write')) return tooMany()
    const data = await body(req)
    const itemId = str(data.itemId, 60)
    const changePlan = 'plan' in data
    const newPlan = parsePlan(data.plan) ? planKey(parsePlan(data.plan)!) : null
    const quantity = 'quantity' in data ? Math.floor(num(data.quantity)) : NaN
    if (!itemId || (!changePlan && !(quantity >= 0 && quantity <= 9999))) return fail('Please choose a valid quantity.')
    const customer = await currentCustomer(req)
    const { cart, setCookie } = await findCart(req, customer)
    if (!cart) return fail('Your basket is empty.', 404)
    const items = ((cart.items as unknown as Doc[]) || [])
      .map((i) =>
        String(i.itemId || i.id) === itemId
          ? { ...i, ...(quantity >= 0 && quantity <= 9999 ? { quantity } : {}), ...(changePlan ? { plan: newPlan || null } : {}) }
          : i,
      )
      .filter((i) => Number(i.quantity) > 0)
    const updated = (await req.payload.update({ collection: 'carts', id: cart.id as number, data: { items } as never, overrideAccess: true, depth: 0 })) as unknown as Doc
    return respond(req, updated, customer, setCookie)
  },
}

const cleanAddress = (v: unknown) => {
  const a = (v && typeof v === 'object' ? v : {}) as unknown as Doc
  const country = str(a.country, 2).toUpperCase()
  return COUNTRY_CODES.has(country) ? { country, region: str(a.region, 60), postcode: str(a.postcode, 20) } : undefined
}

/** POST /api/store/cart/update — currency, coupons, gift cards, points, address and shipping choice. */
const updateCheckout: Endpoint = {
  // up-security: public by design (only the visitor's own basket from its secret cookie); rate limited, every value validated.
  path: '/store/cart/update',
  method: 'post',
  handler: async (req) => {
    const off = await storeOff(req)
    if (off) return off
    if (limited(req, 'cart-update', 40)) return tooMany()
    const data = await body(req)
    const customer = await currentCustomer(req)
    let { cart, setCookie } = await findCart(req, customer)
    const settings = await getStoreSettings(req.payload)
    if (!cart) ({ cart, setCookie } = await createCart(req, customer, publicStoreSettings(settings).baseCurrency))
    const state = { ...((cart!.checkout as CheckoutState) || {}) }
    if ('currency' in data) {
      const code = str(data.currency, 3).toUpperCase()
      if (storeCurrencies(settings).some((c) => c.code === code)) state.currency = code
    }
    const list = (v: unknown, max: number) =>
      (Array.isArray(v) ? v : []).map((c) => str(c, 40).toUpperCase()).filter((c) => /^[A-Z0-9-]{2,40}$/.test(c)).slice(0, max)
    if ('couponCodes' in data) {
      // Guessing coupon codes is slowed down.
      if (limited(req, 'coupon', 15)) return tooMany()
      state.couponCodes = list(data.couponCodes, 5)
    }
    if ('giftCardCodes' in data) {
      if (limited(req, 'giftcard', 10)) return tooMany()
      state.giftCardCodes = list(data.giftCardCodes, 3)
    }
    if ('pointsToUse' in data) state.pointsToUse = Math.max(0, Math.floor(num(data.pointsToUse) || 0))
    if ('shippingAddress' in data) state.shippingAddress = cleanAddress(data.shippingAddress)
    if ('billingAddress' in data) state.billingAddress = cleanAddress(data.billingAddress)
    if ('shippingRateId' in data) state.shippingRateId = str(data.shippingRateId, 80)
    if ('paymentMethod' in data) state.paymentMethod = paymentConnector(data.paymentMethod) ? String(data.paymentMethod) : undefined
    const update: Doc = { checkout: state }
    if ('email' in data) {
      const email = str(data.email, 254).toLowerCase()
      if (email && isEmail(email)) {
        state.email = email
        update.customerEmail = email
      }
    }
    if (state.currency) update.currency = state.currency
    const saved = (await req.payload.update({ collection: 'carts', id: cart!.id as number, data: update as never, overrideAccess: true, depth: 0 })) as unknown as Doc
    return respond(req, saved, customer, setCookie)
  },
}

export const cartEndpoints: Endpoint[] = [getCart, addItem, updateItem, updateCheckout]
