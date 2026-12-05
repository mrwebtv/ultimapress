import crypto from 'crypto'
import type { Endpoint, PayloadRequest } from 'payload'

import { getServerSideURL } from '@/utilities/getURL'
import { checkTurnstile } from '@/security/turnstile'
import { storeOff } from '../enabled'
import { clientIp, isShopStaff, rateLimit, tooMany } from '../access'
import { CUSTOMER_AUTH_CONTEXT, customerCookie, loginCustomer, logoutCustomer } from '../customerAuth'
import { getStoreSettings } from '../settings'
import { sendStoreEmail } from '../email/send'
import { orderPdf } from '../invoice'
import { readPrivateFile } from '../collections/catalogue'
import { body, createCart, currentCustomer, fail, findCart, id, isEmail, json, num, safeEqual, str } from './util'

type Doc = Record<string, unknown>
type ID = number | string

const idOf = (v: unknown): ID => (v && typeof v === 'object' ? (v as { id: ID }).id : (v as ID))
const limited = (req: PayloadRequest, what: string, max: number, windowMs = 60_000) => !rateLimit(`${what}:${clientIp(req)}`, max, windowMs)

/** POST /api/store/account/register { email, password, name } */
const register: Endpoint = {
  // up-security: public by design (customers sign up); honeypot, Turnstile and rate limits; always creates a customer, never staff.
  path: '/store/account/register',
  method: 'post',
  handler: async (req) => {
    const off = await storeOff(req)
    if (off) return off
    if (limited(req, 'register', 5, 10 * 60_000)) return tooMany()
    const data = await body(req)
    if (str(data.website, 100)) return fail('Something went wrong. Please try again.')
    try {
      await checkTurnstile(req)
    } catch (err) {
      return fail(err instanceof Error ? err.message : 'The spam check failed.')
    }
    const s = await getStoreSettings(req.payload)
    if (s.allowRegistration === false) return fail('New accounts are not open at the moment.', 403)
    const email = str(data.email, 254).toLowerCase()
    const password = typeof data.password === 'string' ? data.password : ''
    const name = str(data.name, 120)
    if (!isEmail(email)) return fail('Please enter a valid email address.')
    if (password.length < 8 || password.length > 200) return fail('Please choose a password of at least 8 characters.')
    const exists = await req.payload.count({ collection: 'customers', where: { email: { equals: email } }, overrideAccess: true })
    if (exists.totalDocs) return fail('There is already an account with this email. Please log in or reset your password.')
    const customer = (await req.payload.create({
      collection: 'customers',
      overrideAccess: true,
      data: { email, password, name, acceptsMarketing: data.acceptsMarketing === true } as never,
    })) as unknown as Doc
    if (s.rewardsEnabled && s.signupPoints) {
      await req.payload.create({ collection: 'reward-transactions', overrideAccess: true, data: { customer: customer.id as number, points: s.signupPoints, reason: 'Welcome points' } })
    }
    await sendStoreEmail(req.payload, 'account_created', { to: email, vars: { customer_name: name || 'there' } })
    // The customer's own login cookie: an admin logged in in this browser stays logged in.
    const headers = new Headers({ 'Cache-Control': 'no-store' })
    const { cookie } = await loginCustomer(req.payload, email, password)
    headers.append('Set-Cookie', cookie)
    return Response.json({ ok: true }, { headers })
  },
}

/** POST /api/store/account/forgot { email } — always answers the same, so it cannot be used to find accounts. */
const forgot: Endpoint = {
  // up-security: public by design (password reset); limited per visitor address and to 3 emails an hour per email address, and gives the same answer for every email.
  path: '/store/account/forgot',
  method: 'post',
  handler: async (req) => {
    const off = await storeOff(req)
    if (off) return off
    if (limited(req, 'forgot', 5, 10 * 60_000)) return tooMany()
    const data = await body(req)
    const email = str(data.email, 254).toLowerCase()
    // At most 3 reset emails an hour to one address, whoever asks, so nobody can flood an inbox.
    if (isEmail(email) && rateLimit(`forgot-email:${email}`, 3, 60 * 60_000)) {
      try {
        const token = await req.payload.forgotPassword({ collection: 'customers', data: { email }, disableEmail: true, expiration: 3600_000 })
        if (token) {
          await sendStoreEmail(req.payload, 'password_reset', {
            to: email,
            vars: { customer_name: 'there', reset_link: `${getServerSideURL()}/account/reset?token=${encodeURIComponent(String(token))}` },
          })
        }
      } catch {
        /* same answer either way */
      }
    }
    return json({ ok: true, message: 'If there is an account with this email, we have sent a link to reset the password.' })
  },
}

/** POST /api/store/account/wishlist { product, action: 'add' | 'remove' } — for logged-in customers. */
const wishlist: Endpoint = {
  // up-security: customers only: the handler first checks the customer's own login cookie (currentCustomer, verified by Payload) and returns 401 without it.
  path: '/store/account/wishlist',
  method: 'post',
  handler: async (req) => {
    const off = await storeOff(req)
    if (off) return off
    // Who is calling: the customer from their own login cookie (src/store/customerAuth.ts).
    const customer = await currentCustomer(req)
    if (!customer) return fail('Please log in.', 401)
    const data = await body(req)
    const product = id(data.product)
    const list = ((customer.wishlist as unknown[]) || []).map(idOf).map(String)
    let next = list
    if (Array.isArray(data.merge)) {
      const ids = (data.merge as unknown[]).map(id).filter(Boolean).map(String).slice(0, 200)
      next = [...new Set([...list, ...ids])]
    } else if (product) {
      next = data.action === 'remove' ? list.filter((p) => p !== String(product)) : [...new Set([...list, String(product)])]
    }
    // Only real, published products.
    const real = next.length
      ? await req.payload.find({ collection: 'products', where: { and: [{ id: { in: next } }, { _status: { equals: 'published' } }] }, depth: 0, pagination: false, select: { title: true }, overrideAccess: true })
      : { docs: [] }
    const ids = (real.docs as unknown as Doc[]).map((d) => d.id as number).slice(0, 200)
    await req.payload.update({ collection: 'customers', id: customer.id as number, data: { wishlist: ids }, overrideAccess: true })
    return json({ wishlist: ids })
  },
}

/** POST /api/store/account/reorder { order } — puts the items of an earlier order back in the basket. */
const reorder: Endpoint = {
  // up-security: customers only: the handler first checks the customer's own login cookie (currentCustomer, verified by Payload) and returns 401 without it.
  path: '/store/account/reorder',
  method: 'post',
  handler: async (req) => {
    const off = await storeOff(req)
    if (off) return off
    const customer = await currentCustomer(req)
    if (!customer) return fail('Please log in.', 401)
    const data = await body(req)
    const orderId = id(data.order)
    if (!orderId) return fail('Order not found.', 404)
    const order = (await req.payload.findByID({ collection: 'orders', id: orderId, depth: 0, overrideAccess: true }).catch(() => null)) as unknown as Doc | null
    if (!order || String(idOf(order.customer)) !== String(customer.id)) return fail('Order not found.', 404)
    let { cart } = await findCart(req, customer)
    if (!cart) ({ cart } = await createCart(req, customer, String(order.currency || 'EUR')))
    const items = [...((cart!.items as unknown as Doc[]) || [])]
    for (const i of (order.items as unknown as Doc[]) || []) {
      if (!i.product) continue
      items.push({ itemId: crypto.randomUUID(), product: idOf(i.product), variant: i.variant ? idOf(i.variant) : undefined, quantity: Number(i.quantity || 1), options: [] })
    }
    await req.payload.update({ collection: 'carts', id: cart!.id as number, data: { items: items.slice(0, 100) } as never, overrideAccess: true })
    return json({ ok: true, redirect: '/cart' })
  },
}

/** POST /api/store/account/return { order, items: [{ itemId, quantity }], reason } */
const requestReturn: Endpoint = {
  // up-security: customers only: the handler first checks the customer's own login cookie (currentCustomer, verified by Payload) and returns 401 without it.
  path: '/store/account/return',
  method: 'post',
  handler: async (req) => {
    const off = await storeOff(req)
    if (off) return off
    const customer = await currentCustomer(req)
    if (!customer) return fail('Please log in.', 401)
    if (limited(req, 'return', 5)) return tooMany()
    const data = await body(req)
    const orderId = id(data.order)
    const reason = str(data.reason, 2000)
    if (!orderId || !reason) return fail('Please tell us why you would like to return it.')
    const order = (await req.payload.findByID({ collection: 'orders', id: orderId, depth: 0, overrideAccess: true }).catch(() => null)) as unknown as Doc | null
    if (!order || String(idOf(order.customer)) !== String(customer.id)) return fail('Order not found.', 404)
    if (!['processing', 'shipped', 'completed'].includes(String(order.status))) return fail('This order cannot be returned.')
    const lines = (order.items as unknown as Doc[]) || []
    const wanted = (Array.isArray(data.items) ? data.items : [])
      .map((w) => ({ itemId: str((w as unknown as Doc)?.itemId, 40), quantity: Math.floor(num((w as unknown as Doc)?.quantity) || 0) }))
      .filter((w) => w.quantity > 0)
    const items = wanted
      .map((w) => {
        const line = lines.find((l) => l.id === w.itemId)
        if (!line) return null
        return { itemId: w.itemId, title: String(line.title || ''), quantity: Math.min(w.quantity, Number(line.quantity || 0) - Number(line.refundedQty || 0)), restock: true }
      })
      .filter((x): x is NonNullable<typeof x> => Boolean(x && x.quantity > 0))
    if (!items.length) return fail('Please choose what you would like to return.')
    const open = await req.payload.count({ collection: 'return-requests', where: { and: [{ order: { equals: orderId } }, { status: { equals: 'requested' } }] }, overrideAccess: true })
    if (open.totalDocs) return fail('There is already a return request waiting for this order.')
    const doc = (await req.payload.create({
      collection: 'return-requests',
      overrideAccess: true,
      data: { order: orderId as number, customer: customer.id as number, items, reason } as never,
    })) as unknown as Doc
    await sendStoreEmail(req.payload, 'return_requested', {
      to: 'admin',
      vars: {
        customer_name: String(order.customerName || order.customerEmail),
        order_number: String(order.orderNumber),
        return_items: `<ul>${items.map((i) => `<li>${i.quantity} × ${i.title.replace(/[<>&"]/g, '')}</li>`).join('')}</ul>`,
        return_reason: reason,
        admin_link: `/admin/collections/return-requests/${doc.id}`,
      },
    })
    return json({ ok: true })
  },
}

/** GET /api/store/orders/:id/invoice?key= — the PDF invoice, for staff, the customer or the order link. */
const invoice: Endpoint = {
  path: '/store/orders/:id/invoice',
  method: 'get',
  handler: async (req) => {
    const off = await storeOff(req)
    if (off) return off
    const orderId = id(req.routeParams?.id)
    if (!orderId) return fail('Not found', 404)
    const order = (await req.payload.findByID({ collection: 'orders', id: orderId, depth: 0, overrideAccess: true, showHiddenFields: true }).catch(() => null)) as unknown as Doc | null
    if (!order) return fail('Not found', 404)
    const key = new URL(req.url || '', 'http://localhost').searchParams.get('key') || ''
    const customer = await currentCustomer(req)
    const allowed =
      isShopStaff(req.user) ||
      (customer && String(idOf(order.customer)) === String(customer.id)) ||
      (key.length === 48 && safeEqual(String(order.accessToken || ''), key))
    if (!allowed) return fail('Not allowed', 403)
    const kind = new URL(req.url || '', 'http://localhost').searchParams.get('type') === 'packing' && isShopStaff(req.user) ? 'packing' : 'invoice'
    const s = await getStoreSettings(req.payload)
    const site = (await req.payload.findGlobal({ slug: 'site-settings', depth: 0, overrideAccess: true })) as { siteTitle?: string }
    const pdf = await orderPdf(order, s, site.siteTitle || 'Shop', kind)
    const name = kind === 'packing' ? `packing-slip-${order.orderNumber}.pdf` : `invoice-${order.invoiceNumber || order.orderNumber}.pdf`
    return new Response(Buffer.from(pdf), {
      headers: { 'Content-Type': 'application/pdf', 'Content-Disposition': `inline; filename="${name.replace(/[^\w.-]/g, '_')}"`, 'Cache-Control': 'private, no-store' },
    })
  },
}

/** GET /api/store/download/:token — a digital download, within its limit and expiry. */
const download: Endpoint = {
  path: '/store/download/:token',
  method: 'get',
  handler: async (req) => {
    const off = await storeOff(req)
    if (off) return off
    if (limited(req, 'download', 30)) return tooMany()
    const token = String(req.routeParams?.token || '')
    if (!/^[a-f0-9]{48}$/.test(token)) return fail('This download link is not valid.', 404)
    const found = await req.payload.find({ collection: 'download-grants', where: { token: { equals: token } }, limit: 1, depth: 0, overrideAccess: true, showHiddenFields: true })
    const grant = found.docs[0] as unknown as Doc | undefined
    if (!grant) return fail('This download link is not valid.', 404)
    if (grant.expiresAt && new Date(String(grant.expiresAt)).getTime() < Date.now()) return fail('This download link has expired.', 410)
    if (grant.downloadLimit && Number(grant.downloadCount || 0) >= Number(grant.downloadLimit)) return fail('This file has been downloaded the maximum number of times.', 410)
    const order = (await req.payload.findByID({ collection: 'orders', id: idOf(grant.order), depth: 0, overrideAccess: true }).catch(() => null)) as unknown as Doc | null
    if (!order || !['processing', 'shipped', 'completed'].includes(String(order.status))) return fail('This download is not available.', 403)
    const file = (await req.payload.findByID({ collection: 'product-files', id: idOf(grant.file), depth: 0, overrideAccess: true }).catch(() => null)) as unknown as Doc | null
    if (!file?.filename) return fail('This file is missing. Please contact us.', 404)
    const data = await readPrivateFile('downloads', file.filename)
    if (!data) return fail('This file is missing. Please contact us.', 404)
    await req.payload.update({ collection: 'download-grants', id: grant.id as number, data: { downloadCount: Number(grant.downloadCount || 0) + 1 }, overrideAccess: true })
    return new Response(new Uint8Array(data), {
      headers: {
        'Content-Type': String(file.mimeType || 'application/octet-stream'),
        'Content-Disposition': `attachment; filename="${String(file.filename).replace(/[^\w.-]/g, '_')}"`,
        'Cache-Control': 'private, no-store',
        'X-Content-Type-Options': 'nosniff',
      },
    })
  },
}

/** The real type of an uploaded file from its first bytes; null when it is not one we accept. */
function sniffType(data: Buffer | Uint8Array | undefined): string | null {
  if (!data || data.length < 12) return null
  const b = Buffer.from(data.buffer, data.byteOffset, Math.min(data.byteLength, 16))
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg'
  if (b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png'
  if (b.subarray(0, 4).toString('latin1') === 'RIFF' && b.subarray(8, 12).toString('latin1') === 'WEBP') return 'image/webp'
  if (/^GIF8[79]a$/.test(b.subarray(0, 6).toString('latin1'))) return 'image/gif'
  if (b.subarray(0, 5).toString('latin1') === '%PDF-') return 'application/pdf'
  return null
}

/** POST /api/store/upload (form with "file", "kind") — a file for a product option or a review photo. */
const upload: Endpoint = {
  // up-security: public by design (customers attach artwork or review photos); type checked from the file's own bytes (images and PDF only), 8 MB, limited per visitor address and 200 an hour for the whole site, files stay private.
  path: '/store/upload',
  method: 'post',
  handler: async (req) => {
    const off = await storeOff(req)
    if (off) return off
    if (limited(req, 'upload', 10, 10 * 60_000)) return tooMany()
    const data = await body(req)
    if (str(data.website, 100)) return fail('Something went wrong.')
    const file = req.file
    if (!file || !file.data) return fail('Please choose a file.')
    if (file.size > 8 * 1024 * 1024) return fail('The file is too big (8 MB at most).')
    const kind = data.kind === 'review' ? 'review' : 'option'
    const allowed = kind === 'review' ? ['image/jpeg', 'image/png', 'image/webp'] : ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'application/pdf']
    // The type comes from the file's own first bytes, not from what the browser says it is.
    const real = sniffType(file.data)
    if (!real || !allowed.includes(real)) return fail('Please upload a JPG, PNG or WebP image' + (kind === 'option' ? ' or a PDF.' : '.'))
    // A ceiling for the whole site, so many addresses together cannot fill the disk.
    if (!rateLimit('upload:all', 200, 60 * 60_000)) return tooMany()
    file.mimetype = real
    const token = crypto.randomBytes(24).toString('hex')
    const doc = (await req.payload.create({
      collection: 'customer-uploads',
      overrideAccess: true,
      data: { kind, token, approved: false } as never,
      file: { ...file, name: `${Date.now()}-${String(file.name || 'file').replace(/[^\w.-]/g, '_').slice(-80)}` },
    })) as unknown as Doc
    return json({ id: doc.id, token, value: `${doc.id}:${token}`, name: String(file.name || 'file').slice(0, 120) })
  },
}

/** GET /api/store/review-photo/:id — photos of approved reviews (other customer files stay private). */
const reviewPhoto: Endpoint = {
  path: '/store/review-photo/:id',
  method: 'get',
  handler: async (req) => {
    const off = await storeOff(req)
    if (off) return off
    const fileId = id(req.routeParams?.id)
    if (!fileId) return fail('Not found', 404)
    const doc = (await req.payload.findByID({ collection: 'customer-uploads', id: fileId, depth: 0, overrideAccess: true }).catch(() => null)) as unknown as Doc | null
    if (!doc || doc.kind !== 'review' || (!doc.approved && !isShopStaff(req.user)) || !doc.filename) return fail('Not found', 404)
    const data = await readPrivateFile('customer-uploads', doc.filename)
    if (!data) return fail('Not found', 404)
    return new Response(new Uint8Array(data), { headers: { 'Content-Type': String(doc.mimeType || 'image/jpeg'), 'Cache-Control': 'public, max-age=86400', 'X-Content-Type-Options': 'nosniff' } })
  },
}

/** POST /api/store/reviews { product, rating, title, body, name, email, photos: ["id:token"] } — held for approval. */
const review: Endpoint = {
  // up-security: public by design (product reviews); honeypot, Turnstile and rate limits; always saved as "waiting for approval".
  path: '/store/reviews',
  method: 'post',
  handler: async (req) => {
    const off = await storeOff(req)
    if (off) return off
    if (limited(req, 'review', 3, 10 * 60_000)) return tooMany()
    const data = await body(req)
    if (str(data.website, 100)) return json({ ok: true })
    try {
      await checkTurnstile(req)
    } catch (err) {
      return fail(err instanceof Error ? err.message : 'The spam check failed.')
    }
    const s = await getStoreSettings(req.payload)
    if (s.enableReviews === false) return fail('Reviews are closed.', 403)
    const product = id(data.product)
    const rating = Math.round(num(data.rating))
    const text = str(data.body, 5000)
    const customer = await currentCustomer(req)
    const name = str(data.name, 80) || String(customer?.name || '')
    const email = (str(data.email, 254) || String(customer?.email || '')).toLowerCase()
    if (!product || !(rating >= 1 && rating <= 5)) return fail('Please choose a star rating.')
    if (text.length < 5) return fail('Please write a few words.')
    if (!name) return fail('Please enter your name.')
    if (!isEmail(email)) return fail('Please enter a valid email address.')
    const p = (await req.payload.findByID({ collection: 'products', id: product, depth: 0, overrideAccess: true }).catch(() => null)) as unknown as Doc | null
    if (!p || p._status !== 'published') return fail('Product not found.', 404)
    const bought = await req.payload.count({
      collection: 'orders',
      where: {
        and: [
          { 'items.product': { equals: product } },
          { status: { in: ['processing', 'shipped', 'completed'] } },
          customer ? { customer: { equals: customer.id } } : { customerEmail: { equals: email } },
        ],
      },
      overrideAccess: true,
    })
    if (s.reviewsVerifiedOnly && !bought.totalDocs) return fail('Only customers who bought this product can review it.', 403)
    const photos: number[] = []
    for (const v of (Array.isArray(data.photos) ? data.photos : []).slice(0, 4)) {
      const m = /^(\d{1,12}):([a-f0-9]{48})$/.exec(String(v))
      if (!m) continue
      const up = (await req.payload.findByID({ collection: 'customer-uploads', id: Number(m[1]), depth: 0, overrideAccess: true, showHiddenFields: true }).catch(() => null)) as unknown as Doc | null
      if (up && up.kind === 'review' && up.token === m[2]) photos.push(Number(m[1]))
    }
    const doc = (await req.payload.create({
      collection: 'product-reviews',
      overrideAccess: true,
      data: {
        product,
        rating,
        title: str(data.title, 120),
        body: text,
        authorName: name,
        authorEmail: email,
        customer: customer ? (customer.id as number) : undefined,
        verified: bought.totalDocs > 0,
        status: 'pending',
        photos,
      } as never,
    })) as unknown as Doc
    await sendStoreEmail(req.payload, 'review_received', {
      to: 'admin',
      vars: { customer_name: name, product: String(p.title), rating: String(rating), review: text, admin_link: `/admin/collections/product-reviews/${doc.id}` },
    })
    return json({ ok: true, message: 'Thank you! Your review will appear once it has been approved.' })
  },
}

/** POST /api/store/account/login { email, password } — into the customer's own login cookie. */
const login: Endpoint = {
  // up-security: public by design (customer login); limited per visitor address (an address visitors cannot fake), and Payload locks the account for 15 minutes after 5 wrong passwords.
  path: '/store/account/login',
  method: 'post',
  handler: async (req) => {
    const off = await storeOff(req)
    if (off) return off
    if (limited(req, 'login', 10, 10 * 60_000)) return tooMany()
    const data = await body(req)
    const email = str(data.email, 254).toLowerCase()
    const password = typeof data.password === 'string' ? data.password.slice(0, 200) : ''
    if (!isEmail(email) || !password) return fail('The email or password is not right.', 401)
    try {
      const { cookie } = await loginCustomer(req.payload, email, password)
      return Response.json({ ok: true }, { headers: { 'Set-Cookie': cookie, 'Cache-Control': 'no-store' } })
    } catch (err) {
      const locked = err instanceof Error && /locked/i.test(err.message)
      return fail(locked ? 'Too many tries. Please wait 15 minutes, or reset your password.' : 'The email or password is not right.', 401)
    }
  },
}

/** POST /api/store/account/logout — ends the customer login only (an admin login stays). */
const logout: Endpoint = {
  // up-security: only ends the caller's own customer session (from their own cookie); nothing else is changed.
  path: '/store/account/logout',
  method: 'post',
  handler: async (req) => {
    const cookie = await logoutCustomer(req)
    return Response.json({ ok: true }, { headers: { 'Set-Cookie': cookie, 'Cache-Control': 'no-store' } })
  },
}

/** POST /api/store/account/reset { token, password } — a new password from the emailed link, then logged in. */
const reset: Endpoint = {
  // up-security: public by design (password reset); needs the one-time token from the email (expires after an hour), limited per visitor address.
  path: '/store/account/reset',
  method: 'post',
  handler: async (req) => {
    const off = await storeOff(req)
    if (off) return off
    if (limited(req, 'reset', 10, 10 * 60_000)) return tooMany()
    const data = await body(req)
    const token = str(data.token, 200)
    const password = typeof data.password === 'string' ? data.password : ''
    if (!token) return fail('This link has expired or was already used. Please ask for a new one.')
    if (password.length < 8 || password.length > 200) return fail('Please choose at least 8 characters.')
    try {
      const r = await req.payload.resetPassword({ collection: 'customers', data: { token, password }, overrideAccess: true, context: { ...CUSTOMER_AUTH_CONTEXT } })
      const headers = new Headers({ 'Cache-Control': 'no-store' })
      if (r.token) headers.append('Set-Cookie', customerCookie(r.token))
      return Response.json({ ok: true }, { headers })
    } catch {
      return fail('This link has expired or was already used. Please ask for a new one.')
    }
  },
}

/** DELETE /api/store/account/addresses/:id — removes one of the customer's saved addresses. */
const removeAddress: Endpoint = {
  // up-security: customers only: the handler first checks the customer's own login cookie (currentCustomer, verified by Payload) and returns 401 without it.
  path: '/store/account/addresses/:id',
  method: 'delete',
  handler: async (req) => {
    const off = await storeOff(req)
    if (off) return off
    const customer = await currentCustomer(req)
    if (!customer) return fail('Please log in.', 401)
    const addressId = id(req.routeParams?.id)
    if (!addressId) return fail('Not found', 404)
    const found = await req.payload.find({
      collection: 'addresses',
      where: { and: [{ id: { equals: addressId } }, { customer: { equals: customer.id } }] },
      depth: 0,
      limit: 1,
      overrideAccess: true,
    })
    if (!found.docs.length) return fail('Not found', 404)
    await req.payload.delete({ collection: 'addresses', id: addressId, overrideAccess: true })
    return json({ ok: true })
  },
}

export const accountEndpoints: Endpoint[] = [register, login, logout, reset, forgot, wishlist, reorder, requestReturn, invoice, download, upload, reviewPhoto, review, removeAddress]
