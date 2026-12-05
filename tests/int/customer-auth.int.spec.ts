import { beforeEach, describe, expect, it, vi } from 'vitest'

// Payload's own token check is replaced here: it "accepts" the token "customer-ok" (a customer)
// and "admin-ok" (an admin user), so these tests check which cookie the store reads.
const seen: string[] = []
vi.mock('payload', () => ({
  executeAuthStrategies: async ({ headers }: { headers: Headers }) => {
    const auth = headers.get('Authorization') || ''
    seen.push(auth)
    if (auth === 'JWT customer-ok') return { user: { id: 7, collection: 'customers', _sid: 's1' } }
    if (auth === 'JWT admin-ok') return { user: { id: 1, collection: 'users' } }
    return { user: null }
  },
  createLocalReq: async () => ({}),
  logoutOperation: async () => true,
}))

const { CUSTOMER_COOKIE, clearCustomerCookie, customerCookie, customerFromHeaders } = await import('@/store/customerAuth')
const payload = {} as never
const h = (init: Record<string, string>) => new Headers(init)

describe('shop customers have their own login cookie', () => {
  beforeEach(() => {
    seen.length = 0
  })

  it('reads the customer from up-customer-token, and only from it', async () => {
    const both = h({ cookie: `payload-token=admin-ok; ${CUSTOMER_COOKIE}=customer-ok`, host: 'shop.test' })
    expect(await customerFromHeaders(payload, both)).toMatchObject({ id: 7, collection: 'customers' })
    // The admin's cookie is never passed on as the customer's login.
    expect(seen).toEqual(['JWT customer-ok'])
  })

  it('an admin login alone is not a customer', async () => {
    expect(await customerFromHeaders(payload, h({ cookie: 'payload-token=admin-ok' }))).toBeNull()
    expect(seen).toEqual([])
  })

  it('a token of another kind of account in the customer cookie is refused', async () => {
    expect(await customerFromHeaders(payload, h({ cookie: `${CUSTOMER_COOKIE}=admin-ok` }))).toBeNull()
  })

  it('a change requested from another site does not get the customer', async () => {
    const cookie = `${CUSTOMER_COOKIE}=customer-ok`
    expect(await customerFromHeaders(payload, h({ cookie, host: 'shop.test', origin: 'https://evil.test' }), 'POST')).toBeNull()
    expect(await customerFromHeaders(payload, h({ cookie, host: 'shop.test', 'sec-fetch-site': 'cross-site' }), 'POST')).toBeNull()
    expect(await customerFromHeaders(payload, h({ cookie, host: 'shop.test', origin: 'https://shop.test' }), 'POST')).not.toBeNull()
    expect(await customerFromHeaders(payload, h({ cookie, host: 'shop.test' }), 'GET')).not.toBeNull()
  })

  it('logging in and out sets and clears only the customer cookie', () => {
    const set = customerCookie('abc')
    expect(set.startsWith(`${CUSTOMER_COOKIE}=abc;`)).toBe(true)
    expect(set).toMatch(/HttpOnly/)
    expect(set).toMatch(/SameSite=Lax/)
    expect(set).not.toMatch(/payload-token/)
    const cleared = clearCustomerCookie()
    expect(cleared.startsWith(`${CUSTOMER_COOKIE}=;`)).toBe(true)
    expect(cleared).toMatch(/Max-Age=0/)
  })
})
