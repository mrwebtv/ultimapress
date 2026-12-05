import { afterEach, describe, expect, it } from 'vitest'

import { useSecureCookies } from '@/utilities/secureCookies'
import { customerCookie } from '@/store/customerAuth'

const saved = { DOMAIN: process.env.DOMAIN, SITE_URL: process.env.SITE_URL }
afterEach(() => {
  process.env.DOMAIN = saved.DOMAIN ?? ''
  process.env.SITE_URL = saved.SITE_URL ?? ''
})

describe('login cookies are Secure once the site has its https address', () => {
  it('Secure with a domain', () => {
    process.env.SITE_URL = ''
    process.env.DOMAIN = 'shop.example.com'
    expect(useSecureCookies()).toBe(true)
    expect(customerCookie('t')).toContain('; Secure')
  })

  it('not Secure on a site opened by its IP over http, so logging in still works', () => {
    process.env.SITE_URL = 'http://203.0.113.7'
    process.env.DOMAIN = ''
    expect(useSecureCookies()).toBe(false)
    expect(customerCookie('t')).not.toContain('Secure')
  })
})
