import { createLocalReq, executeAuthStrategies, logoutOperation, type Payload, type PayloadRequest } from 'payload'
import { useSecureCookies } from '@/utilities/secureCookies'

/**
 * Shop customers have their own login cookie, separate from the admin's.
 *
 * Payload keeps one login per browser in `payload-token`. If customers used it too, a
 * customer login would end the admin's session (and the other way round). So customers log
 * in only through the store's endpoints (/api/store/account/*, checkout), which put their
 * token in `up-customer-token`. Payload's own customer login and reset routes are refused
 * (src/store/plugin.ts), and `req.user` is only ever an admin user. The store reads the
 * customer from this cookie with `customerFromRequest` / `customerFromHeaders`.
 *
 * The token is Payload's normal one: Payload checks it (signature, expiry and session) when
 * it is passed as an `Authorization: JWT …` header, exactly as for its own cookie.
 */
export const CUSTOMER_COOKIE = 'up-customer-token'

/** Lets a store endpoint log a customer in (Payload's own customer login routes are refused). */
export const CUSTOMER_AUTH_CONTEXT = { upCustomerAuth: true } as const

/** Customer tokens last as long as the customers collection's tokenExpiration (30 days). */
const MAX_AGE_SECONDS = 60 * 60 * 24 * 30

type CustomerUser = { id: number | string; collection: 'customers'; _sid?: string } & Record<string, unknown>

function readCookie(header: string | null | undefined, name: string): string | null {
  if (!header) return null
  for (const part of header.split(';')) {
    const i = part.indexOf('=')
    if (i < 0) continue
    if (part.slice(0, i).trim() === name) {
      try {
        return decodeURIComponent(part.slice(i + 1).trim()) || null
      } catch {
        return null
      }
    }
  }
  return null
}

/**
 * A request that changes something must come from this site: with SameSite=Lax browsers
 * do not send the cookie on cross-site POSTs, and this also refuses one whose Origin is
 * another site (the same protection Payload applies to its own cookie).
 */
function sameSite(headers: Headers, method?: string): boolean {
  if (!method || method === 'GET' || method === 'HEAD') return true
  const origin = headers.get('origin')
  if (!origin) return headers.get('sec-fetch-site') !== 'cross-site'
  const host = headers.get('x-forwarded-host') || headers.get('host')
  try {
    return Boolean(host) && new URL(origin).host === host
  } catch {
    return false
  }
}

/** The logged-in customer for these request headers, checked by Payload; null when none. */
export async function customerFromHeaders(payload: Payload, headers: Headers, method?: string): Promise<CustomerUser | null> {
  const token = readCookie(headers.get('cookie'), CUSTOMER_COOKIE)
  if (!token || token.length > 4096 || !sameSite(headers, method)) return null
  try {
    const { user } = await executeAuthStrategies({ headers: new Headers({ Authorization: `JWT ${token}` }), payload })
    return user && (user as { collection?: string }).collection === 'customers' ? (user as unknown as CustomerUser) : null
  } catch {
    return null
  }
}

/** The logged-in customer of an API request. */
export const customerFromRequest = (req: PayloadRequest) =>
  req.headers ? customerFromHeaders(req.payload, req.headers, req.method) : Promise.resolve(null)

/** Set-Cookie for a customer login (Path=/, HttpOnly, SameSite=Lax, Secure once the site has its https address). */
export function customerCookie(token: string, maxAgeSeconds = MAX_AGE_SECONDS) {
  const secure = useSecureCookies() ? '; Secure' : ''
  return `${CUSTOMER_COOKIE}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAgeSeconds}${secure}`
}

/** Set-Cookie that removes the customer login. */
export const clearCustomerCookie = () => customerCookie('', 0)

/** Logs a customer in and returns the Set-Cookie for the store's own cookie. */
export async function loginCustomer(payload: Payload, email: string, password: string): Promise<{ cookie: string; user: CustomerUser }> {
  const r = await payload.login({ collection: 'customers', data: { email, password }, overrideAccess: true, context: { ...CUSTOMER_AUTH_CONTEXT } })
  if (!r.token || !r.user) throw new Error('Login failed')
  return { cookie: customerCookie(r.token), user: r.user as unknown as CustomerUser }
}

/** Ends the customer's session (their token stops working) and returns the cookie to clear it. */
export async function logoutCustomer(req: PayloadRequest): Promise<string> {
  const customer = await customerFromRequest(req)
  if (customer) {
    const local = await createLocalReq({ user: customer as never, context: { ...CUSTOMER_AUTH_CONTEXT } }, req.payload)
    await logoutOperation({ collection: req.payload.collections.customers, req: local }).catch(() => null)
  }
  return clearCustomerCookie()
}
