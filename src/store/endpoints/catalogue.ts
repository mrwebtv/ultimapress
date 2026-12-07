import type { Endpoint, PayloadRequest } from 'payload'

import { storeOff } from '../enabled'
import { clientIp, rateLimit, tooMany } from '../access'
import { displayRules, productCard, productView, type ViewContext } from '../catalogue'
import { getStoreSettings, publicStoreSettings } from '../settings'
import { browserStoreSettings, paymentConnectors } from '../payments'
import { runSubscriptions } from '../subscriptions/engine'
import { orderEmailVars } from '../orderEmail'
import { escapeHtml, sendStoreEmail } from '../email/send'
import { CART_COOKIE, cookieHeader, currentCustomer, fail, json, safeEqual, str } from './util'

type Doc = Record<string, unknown>
type ID = number | string
const idOf = (v: unknown): ID => (v && typeof v === 'object' ? (v as { id: ID }).id : (v as ID))

const limited = (req: PayloadRequest, what: string, max = 120) => !rateLimit(`${what}:${clientIp(req)}`, max, 60_000)

/** The visitor's currency (cookie) and customer group prices. */
async function viewContext(req: PayloadRequest): Promise<ViewContext> {
  const cookie = (req.headers.get('cookie') || '').match(/(?:^|;\s*)up_currency=([A-Z]{3})/)
  const customer = await currentCustomer(req)
  let customerGroup: ViewContext['customerGroup'] = null
  let taxExempt = false
  if (customer?.group) {
    const g = (await req.payload.findByID({ collection: 'customer-groups', id: idOf(customer.group), depth: 0, overrideAccess: true }).catch(() => null)) as unknown as Doc | null
    if (g) {
      customerGroup = { id: g.id as ID, discountPercent: g.discountPercent as number }
      taxExempt = Boolean(g.taxExempt)
    }
  }
  return { currency: cookie?.[1] || null, customerGroup, taxExempt }
}

/** GET /api/store/config — public shop settings (never any keys). */
const config: Endpoint = {
  path: '/store/config',
  method: 'get',
  handler: async (req) => {
    const off = await storeOff(req)
    if (off) return off
    return json(await browserStoreSettings(req.payload, await getStoreSettings(req.payload), req))
  },
}

/** GET /api/store/product/:slug — a published product for quick view. */
const product: Endpoint = {
  path: '/store/product/:slug',
  method: 'get',
  handler: async (req) => {
    const off = await storeOff(req)
    if (off) return off
    if (limited(req, 'product-view', 240)) return tooMany()
    const slug = str(req.routeParams?.slug, 200)
    if (!slug) return fail('Not found', 404)
    const res = await req.payload.find({ collection: 'products', where: { and: [{ slug: { equals: slug } }, { _status: { equals: 'published' } }] }, depth: 2, limit: 1, overrideAccess: true })
    const doc = res.docs[0] as unknown as Doc | undefined
    if (!doc) return fail('Not found', 404)
    return json(await productView(req.payload, doc, await viewContext(req)))
  },
}

/** GET /api/store/products?ids=1,2,3 — cards for the wishlist, compare and recently viewed. */
const products: Endpoint = {
  path: '/store/products',
  method: 'get',
  handler: async (req) => {
    const off = await storeOff(req)
    if (off) return off
    if (limited(req, 'product-list', 240)) return tooMany()
    const url = new URL(req.url || 'http://x')
    const ids = (url.searchParams.get('ids') || '')
      .split(',')
      .filter((x) => /^\d{1,12}$/.test(x))
      .slice(0, 40)
      .map(Number)
    if (!ids.length) return json({ products: [] })
    const full = url.searchParams.get('full') === '1'
    const ctx = await viewContext(req)
    const res = await req.payload.find({ collection: 'products', where: { and: [{ id: { in: ids } }, { _status: { equals: 'published' } }] }, depth: full ? 2 : 1, limit: 40, overrideAccess: true })
    const docs = ids.map((i) => (res.docs as unknown as Doc[]).find((d) => d.id === i)).filter(Boolean) as unknown as Doc[]
    if (full) return json({ products: await Promise.all(docs.map((d) => productView(req.payload, d, ctx))) })
    const rules = await displayRules(req.payload, ctx)
    return json({ products: docs.map((d) => productCard(rules, ctx, d)) })
  },
}

/** GET /api/store/cross-sells?ids=1,2 — products suggested in the basket for what is in it. */
const crossSells: Endpoint = {
  path: '/store/cross-sells',
  method: 'get',
  handler: async (req) => {
    const off = await storeOff(req)
    if (off) return off
    if (limited(req, 'cross-sells', 120)) return tooMany()
    const ids = (new URL(req.url || 'http://x').searchParams.get('ids') || '')
      .split(',')
      .filter((x) => /^\d{1,12}$/.test(x))
      .slice(0, 50)
      .map(Number)
    if (!ids.length) return json({ products: [] })
    const inCart = await req.payload.find({ collection: 'products', where: { id: { in: ids } }, depth: 0, limit: 50, overrideAccess: true, select: { crossSells: true } })
    const wanted = [...new Set((inCart.docs as unknown as Doc[]).flatMap((d) => ((d.crossSells as unknown[]) || []).map(idOf)))].filter((x) => !ids.includes(Number(x))).slice(0, 8)
    if (!wanted.length) return json({ products: [] })
    const res = await req.payload.find({ collection: 'products', where: { and: [{ id: { in: wanted } }, { _status: { equals: 'published' } }] }, depth: 1, limit: 8, overrideAccess: true })
    const ctx = await viewContext(req)
    const rules = await displayRules(req.payload, ctx)
    return json({ products: (res.docs as unknown as Doc[]).map((d) => productCard(rules, ctx, d)) })
  },
}

/** GET /api/store/search?q= — suggestions while typing. */
const search: Endpoint = {
  path: '/store/search',
  method: 'get',
  handler: async (req) => {
    const off = await storeOff(req)
    if (off) return off
    if (limited(req, 'product-search', 120)) return tooMany()
    const q = (new URL(req.url || 'http://x').searchParams.get('q') || '').trim().toLowerCase().slice(0, 80)
    if (q.length < 2) return json({ products: [] })
    const words = q.split(/\s+/).filter(Boolean).slice(0, 5)
    const res = await req.payload.find({
      collection: 'products',
      where: { and: [{ _status: { equals: 'published' } }, ...words.map((w) => ({ searchText: { contains: w } }))] },
      depth: 1,
      limit: 8,
      sort: '-totalSales',
      overrideAccess: true,
    })
    const ctx = await viewContext(req)
    const rules = await displayRules(req.payload, ctx)
    return json({ products: (res.docs as unknown as Doc[]).map((d) => productCard(rules, ctx, d)) })
  },
}

/** GET /api/store/cart/restore?token= — the link in the abandoned basket email: brings the basket back. */
const restore: Endpoint = {
  path: '/store/cart/restore',
  method: 'get',
  handler: async (req) => {
    const off = await storeOff(req)
    if (off) return off
    if (limited(req, 'cart-restore', 20)) return tooMany()
    const token = new URL(req.url || 'http://x').searchParams.get('token') || ''
    const back = (path: string, cookie?: string) =>
      new Response(null, { status: 303, headers: { Location: path, 'Cache-Control': 'no-store', ...(cookie ? { 'Set-Cookie': cookie } : {}) } })
    if (!/^[a-f0-9]{48}$/.test(token)) return back('/cart')
    const res = await req.payload.find({ collection: 'carts', where: { recoveryToken: { equals: token } }, limit: 1, depth: 0, overrideAccess: true, showHiddenFields: true })
    const cart = res.docs[0] as unknown as Doc | undefined
    if (!cart || cart.purchasedAt || typeof cart.recoveryToken !== 'string' || !safeEqual(cart.recoveryToken, token)) return back('/cart')
    return back('/cart', cookieHeader(CART_COOKIE, `${cart.id}.${cart.secret}`))
  },
}

/**
 * POST /api/store/cron — called by the server itself every 10 minutes (src/instrumentation.ts):
 * abandoned basket emails, unpaid card/PayPal orders older than a day are cancelled
 * (their stock was never taken), and subscription renewals, retries and reminders.
 */
const cron: Endpoint = {
  path: '/store/cron',
  method: 'post',
  handler: async (req) => {
    const secret = process.env.CRON_SECRET
    const auth = req.headers.get('authorization') || ''
    if (!secret || !safeEqual(auth, `Bearer ${secret}`)) return fail('Not allowed.', 403)
    const off = await storeOff(req)
    if (off) return json({ skipped: 'store off' })
    const payload = req.payload
    const s = await getStoreSettings(payload)
    let reminded = 0
    let cancelled = 0

    if (s.abandonedCartEmails) {
      const hours = Math.max(1, Number(s.abandonedCartHours || 4))
      const before = new Date(Date.now() - hours * 3600_000).toISOString()
      const notBefore = new Date(Date.now() - 7 * 86400_000).toISOString()
      const res = await payload.find({
        collection: 'carts',
        where: {
          and: [
            { customerEmail: { exists: true } },
            { reminderSentAt: { exists: false } },
            { purchasedAt: { exists: false } },
            { updatedAt: { less_than: before } },
            { updatedAt: { greater_than: notBefore } },
          ],
        },
        depth: 1,
        limit: 50,
        overrideAccess: true,
        showHiddenFields: true,
      })
      const site = process.env.NEXT_PUBLIC_SERVER_URL || ''
      for (const cart of res.docs as unknown as Doc[]) {
        const items = (cart.items as unknown as Doc[]) || []
        // Mark first so a slow mail server never sends two reminders.
        await payload.update({ collection: 'carts', id: cart.id as ID, data: { reminderSentAt: new Date().toISOString() } as never, overrideAccess: true })
        if (!items.length || !cart.customerEmail) continue
        const list = items
          .map((i) => `<li>${escapeHtml(String((i.product as unknown as Doc | undefined)?.title || 'Item'))} × ${Number(i.quantity || 1)}</li>`)
          .join('')
        const vars = await orderEmailVars(payload, { customerName: '', customerEmail: cart.customerEmail } as unknown as Doc, {
          cart_items: `<ul>${list}</ul>`,
          cart_link: `${site}/api/store/cart/restore?token=${cart.recoveryToken}`,
          customer_name: '',
        })
        await sendStoreEmail(payload, 'abandoned_cart', { to: String(cart.customerEmail), vars }).catch(() => null)
        reminded++
      }
    }

    // Unpaid orders paid on the provider's page (card, PayPal...): the customer never finished paying.
    // Subscription renewals are left to the subscription retries.
    const online = paymentConnectors().filter((c) => !c.offline).map((c) => c.id)
    const stale = await payload.find({
      collection: 'orders',
      where: {
        and: [
          { status: { equals: 'pending' } },
          { paymentStatus: { equals: 'unpaid' } },
          { paymentMethod: { in: online } },
          { createdVia: { not_equals: 'renewal' } },
          { createdAt: { less_than: new Date(Date.now() - 24 * 3600_000).toISOString() } },
        ],
      },
      depth: 0,
      limit: 50,
      overrideAccess: true,
    })
    for (const o of stale.docs as unknown as Doc[]) {
      await payload.update({ collection: 'orders', id: o.id as ID, data: { status: 'cancelled' } as never, overrideAccess: true, context: { silent: true } })
      cancelled++
    }
    const subscriptions = await runSubscriptions(payload)
    return json({ reminded, cancelled, subscriptions })
  },
}

export const catalogueEndpoints: Endpoint[] = [config, product, products, crossSells, search, restore, cron]
