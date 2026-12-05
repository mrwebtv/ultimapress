import crypto from 'crypto'
import { useSecureCookies } from '@/utilities/secureCookies'
import { addDataAndFileToRequest, type PayloadRequest } from 'payload'

import { customerFromRequest } from '../customerAuth'

type Doc = Record<string, unknown>

export const CART_COOKIE = 'up_cart'

export const json = (data: unknown, init: ResponseInit = {}) =>
  Response.json(data, { ...init, headers: { 'Cache-Control': 'no-store', ...(init.headers || {}) } })

export const fail = (error: string, status = 400) => json({ error }, { status })

/** The request body (JSON or a form with a file), never trusted: every value is checked where it is used. */
export async function body(req: PayloadRequest): Promise<Doc> {
  try {
    await addDataAndFileToRequest(req)
  } catch {
    return {}
  }
  const data = req.data as unknown
  return data && typeof data === 'object' && !Array.isArray(data) ? (data as unknown as Doc) : {}
}

export const str = (v: unknown, max = 200) => (typeof v === 'string' ? v.trim().slice(0, max) : '')
export const num = (v: unknown) => (typeof v === 'number' ? v : typeof v === 'string' && v.trim() !== '' ? Number(v) : NaN)
export const id = (v: unknown): number | string | null => {
  if (typeof v === 'number' && Number.isInteger(v) && v > 0) return v
  if (typeof v === 'string' && /^\d{1,12}$/.test(v)) return Number(v)
  return null
}
export const isEmail = (v: string) => /^[^\s@<>]{1,64}@[^\s@<>]{1,190}\.[a-z]{2,}$/i.test(v)

export function getCookie(req: PayloadRequest, name: string): string | null {
  const raw = req.headers.get('cookie') || ''
  for (const part of raw.split(';')) {
    const [k, ...rest] = part.trim().split('=')
    if (k === name) return decodeURIComponent(rest.join('='))
  }
  return null
}

export function cookieHeader(name: string, value: string, maxAgeDays = 30) {
  const secure = useSecureCookies() ? '; Secure' : ''
  return `${name}=${encodeURIComponent(value)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAgeDays * 86400}${secure}`
}

export const safeEqual = (a: string, b: string) => {
  const x = Buffer.from(a)
  const y = Buffer.from(b)
  return x.length === y.length && crypto.timingSafeEqual(x, y)
}

export const newSecret = () => crypto.randomBytes(24).toString('hex')

/** The logged-in shop customer (full record), or null. */
/**
 * The logged-in shop customer, from their own login cookie (not req.user, which is only ever
 * an admin user: customers and admins can be logged in at the same time).
 */
export async function currentCustomer(req: PayloadRequest): Promise<Doc | null> {
  const me = await customerFromRequest(req)
  if (!me) return null
  return (await req.payload.findByID({ collection: 'customers', id: me.id, depth: 0, overrideAccess: true }).catch(() => null)) as unknown as Doc | null
}

/** The visitor's basket: theirs if logged in (a guest basket is merged in), otherwise the one in the cookie. */
export async function findCart(req: PayloadRequest, customer: Doc | null): Promise<{ cart: Doc | null; setCookie?: string }> {
  const payload = req.payload
  const cookie = getCookie(req, CART_COOKIE)
  let guest: Doc | null = null
  if (cookie && /^\d{1,12}\.[a-f0-9]{48}$/.test(cookie)) {
    const [cid, secret] = cookie.split('.')
    const found = (await payload.findByID({ collection: 'carts', id: Number(cid), depth: 0, overrideAccess: true }).catch(() => null)) as unknown as Doc | null
    if (found && typeof found.secret === 'string' && safeEqual(found.secret, secret) && !found.purchasedAt) guest = found
  }
  if (!customer) return { cart: guest }

  const mine = await payload.find({
    collection: 'carts',
    where: { and: [{ customer: { equals: customer.id } }, { purchasedAt: { exists: false } }] },
    sort: '-updatedAt',
    limit: 1,
    depth: 0,
    overrideAccess: true,
  })
  let cart = (mine.docs[0] as unknown as Doc | undefined) || null
  if (guest && (!guest.customer || guest.customer === customer.id) && guest.id !== cart?.id) {
    if (!cart) {
      cart = (await payload.update({ collection: 'carts', id: guest.id as number, data: { customer: customer.id as number, customerEmail: String(customer.email) }, overrideAccess: true, depth: 0 })) as unknown as Doc
    } else {
      // Logged in with things in a guest basket: add them to the customer's basket.
      const items = [...((cart.items as unknown as Doc[]) || []), ...((guest.items as unknown as Doc[]) || [])]
      cart = (await payload.update({ collection: 'carts', id: cart.id as number, data: { items } as never, overrideAccess: true, depth: 0 })) as unknown as Doc
      await payload.delete({ collection: 'carts', id: guest.id as number, overrideAccess: true }).catch(() => null)
    }
    return { cart, setCookie: cookieHeader(CART_COOKIE, '', 0) }
  }
  return { cart }
}

/** Makes a new basket and the cookie that identifies it. */
export async function createCart(req: PayloadRequest, customer: Doc | null, currency: string) {
  const secret = newSecret()
  const cart = (await req.payload.create({
    collection: 'carts',
    overrideAccess: true,
    depth: 0,
    data: {
      items: [],
      secret,
      currency,
      customer: customer ? (customer.id as number) : undefined,
      customerEmail: customer ? String(customer.email) : undefined,
      recoveryToken: newSecret(),
    } as never,
  })) as unknown as Doc
  return { cart, setCookie: customer ? undefined : cookieHeader(CART_COOKIE, `${cart.id}.${secret}`) }
}

