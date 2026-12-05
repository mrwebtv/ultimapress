import { describe, expect, it } from 'vitest'

import { clientIpFromHeaders, isCloudflare } from '@/utilities/clientIp'

const h = (o: Record<string, string>) => new Headers(o)

describe('clientIp: the visitor address cannot be faked', () => {
  it('uses the address Caddy recorded', () => {
    expect(clientIpFromHeaders(h({ 'x-forwarded-for': '203.0.113.7' }))).toBe('203.0.113.7')
  })

  it('ignores a CF-Connecting-IP sent by the visitor', () => {
    expect(clientIpFromHeaders(h({ 'x-forwarded-for': '203.0.113.7', 'cf-connecting-ip': '1.2.3.4' }))).toBe('203.0.113.7')
  })

  it('ignores X-Real-IP sent by the visitor', () => {
    expect(clientIpFromHeaders(h({ 'x-forwarded-for': '203.0.113.7', 'x-real-ip': '1.2.3.4' }))).toBe('203.0.113.7')
  })

  it('takes the last X-Forwarded-For entry, not one the visitor added in front', () => {
    expect(clientIpFromHeaders(h({ 'x-forwarded-for': '1.2.3.4, 203.0.113.7' }))).toBe('203.0.113.7')
  })

  it('believes CF-Connecting-IP when the connection came from Cloudflare', () => {
    expect(isCloudflare('162.158.1.1')).toBe(true)
    expect(isCloudflare('2606:4700::1')).toBe(true)
    expect(clientIpFromHeaders(h({ 'x-forwarded-for': '162.158.1.1', 'cf-connecting-ip': '198.51.100.9' }))).toBe('198.51.100.9')
  })

  it('returns nothing for junk', () => {
    expect(clientIpFromHeaders(h({ 'x-forwarded-for': 'not-an-ip' }))).toBe('')
    expect(clientIpFromHeaders(h({}))).toBe('')
  })
})
