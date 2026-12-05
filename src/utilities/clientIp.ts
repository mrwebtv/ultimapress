import net from 'net'

/**
 * The visitor's real address, for rate limits, Turnstile and logs.
 *
 * The site runs behind Caddy (docker-compose.yml), which does not trust what the visitor
 * sends in X-Forwarded-For: it replaces it with the address the connection really came
 * from. So the last entry of X-Forwarded-For is the one to trust. Headers such as
 * CF-Connecting-IP and X-Real-IP reach the site exactly as the visitor typed them, so they
 * are only believed when the connection itself came from Cloudflare's network (a site using
 * Cloudflare's proxy), where Cloudflare sets CF-Connecting-IP itself.
 *
 * Cloudflare's ranges: https://www.cloudflare.com/ips/ (last changed September 2023).
 */
const CLOUDFLARE_V4 = [
  '103.21.244.0/22',
  '103.22.200.0/22',
  '103.31.4.0/22',
  '104.16.0.0/13',
  '104.24.0.0/14',
  '108.162.192.0/18',
  '131.0.72.0/22',
  '141.101.64.0/18',
  '162.158.0.0/15',
  '172.64.0.0/13',
  '173.245.48.0/20',
  '188.114.96.0/20',
  '190.93.240.0/20',
  '197.234.240.0/22',
  '198.41.128.0/17',
]
const CLOUDFLARE_V6 = [
  '2400:cb00::/32',
  '2606:4700::/32',
  '2803:f800::/32',
  '2405:b500::/32',
  '2405:8100::/32',
  '2a06:98c0::/29',
  '2c0f:f248::/32',
]

const cloudflare = new net.BlockList()
for (const r of CLOUDFLARE_V4) {
  const [a, p] = r.split('/')
  cloudflare.addSubnet(a, Number(p), 'ipv4')
}
for (const r of CLOUDFLARE_V6) {
  const [a, p] = r.split('/')
  cloudflare.addSubnet(a, Number(p), 'ipv6')
}

const clean = (v: string | null | undefined) => {
  const s = (v || '').trim().replace(/^\[|\]$/g, '').replace(/^::ffff:/i, '')
  return net.isIP(s) ? s : ''
}

export const isCloudflare = (ip: string) => {
  const v = net.isIP(ip)
  return v === 4 ? cloudflare.check(ip, 'ipv4') : v === 6 ? cloudflare.check(ip, 'ipv6') : false
}

/** The real address of the visitor for these request headers ('' when it cannot be told). */
export function clientIpFromHeaders(headers: Headers): string {
  // The address the connection came from, as Caddy recorded it (the last entry).
  const forwarded = (headers.get('x-forwarded-for') || '').split(',')
  const peer = clean(forwarded[forwarded.length - 1])
  if (peer && isCloudflare(peer)) {
    const cf = clean(headers.get('cf-connecting-ip'))
    if (cf) return cf
  }
  return peer
}

export const clientIp = (req: { headers: Headers }) => clientIpFromHeaders(req.headers)
