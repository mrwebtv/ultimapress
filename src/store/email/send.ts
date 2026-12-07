import type { Payload, PayloadRequest } from 'payload'

import { getServerSideURL } from '@/utilities/getURL'
import { getStoreSettings } from '../settings'
import { EMAIL_DEFAULTS, type StoreEmailEvent } from './defaults'

/** Placeholders whose value is already HTML built by the store (tables, lists). Everything else is escaped. */
const HTML_VARS = new Set(['order_summary', 'cart_items', 'return_items', 'downloads'])

export const escapeHtml = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;')

const linkify = (s: string) =>
  s.replace(/(https?:\/\/[^\s<]+)/g, (url) => `<a href="${url}" style="color:#4f46e5">${url}</a>`)

/** Fills in {{placeholders}} in plain text written by the owner and turns it into simple HTML. */
export function renderTemplate(text: string, vars: Record<string, string>, html: boolean): string {
  return text.replace(/\{\{\s*([a-z_]+)\s*\}\}/g, (_, key: string) => {
    const v = vars[key] ?? ''
    if (!html) return HTML_VARS.has(key) ? v.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim() : v
    return HTML_VARS.has(key) ? v : linkify(escapeHtml(v))
  })
}

function wrap(heading: string, bodyHtml: string, footer: string, site: string) {
  return `<!doctype html><html><body style="margin:0;background:#f4f4f5;font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;color:#18181b">
<div style="max-width:600px;margin:0 auto;padding:24px">
<div style="background:#fff;border-radius:12px;padding:28px">
<h1 style="font-size:22px;margin:0 0 16px">${heading}</h1>
<div style="font-size:15px;line-height:1.6">${bodyHtml}</div>
</div>
<p style="text-align:center;color:#71717a;font-size:12px;margin-top:16px">${footer || escapeHtml(site)}</p>
</div></body></html>`
}

/** Plain text with blank lines between paragraphs → HTML paragraphs (HTML placeholders stay blocks). */
function paragraphs(rendered: string) {
  return rendered
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => (/^<(table|div|ul|ol|p)\b/i.test(p) ? p : `<p style="margin:0 0 14px">${p.replace(/\n/g, '<br>')}</p>`))
    .join('\n')
}

async function adminAddress(payload: Payload): Promise<string | null> {
  const s = await getStoreSettings(payload)
  if (s.notifyEmail) return s.notifyEmail
  try {
    const footer = (await payload.findGlobal({ slug: 'footer', depth: 0, overrideAccess: true })) as { email?: string | null }
    if (footer?.email) return footer.email
  } catch {
    /* no footer */
  }
  const admins = await payload.find({ collection: 'users', where: { role: { equals: 'admin' } }, limit: 1, depth: 0, overrideAccess: true })
  return (admins.docs[0] as { email?: string } | undefined)?.email || null
}

/**
 * Sends one of the store emails, using the owner's wording from Store > Emails (or the
 * default). `to` is an email address, or 'admin' for the shop's notification address.
 */
export async function sendStoreEmail(
  payload: Payload,
  event: StoreEmailEvent,
  opts: {
    to: string | 'admin'
    vars: Record<string, string>
    attachments?: { filename: string; content: Buffer; contentType?: string }[]
    req?: PayloadRequest
  },
): Promise<boolean> {
  try {
    const def = EMAIL_DEFAULTS.find((d) => d.event === event)
    if (!def) return false
    const found = await payload.find({
      collection: 'store-emails',
      where: { event: { equals: event } },
      limit: 1,
      depth: 0,
      overrideAccess: true,
      req: opts.req,
    })
    const custom = found.docs[0] as { enabled?: boolean; subject?: string; heading?: string; body?: string } | undefined
    if (custom && custom.enabled === false) return false
    const to = opts.to === 'admin' ? await adminAddress(payload) : opts.to
    if (!to) return false

    const settings = await getStoreSettings(payload)
    let siteTitle = 'Our shop'
    try {
      const site = (await payload.findGlobal({ slug: 'site-settings', depth: 0, overrideAccess: true })) as { siteTitle?: string }
      siteTitle = site?.siteTitle || siteTitle
    } catch {
      /* default */
    }
    const base = getServerSideURL()
    const vars: Record<string, string> = {
      site_title: siteTitle,
      shop_link: `${base}/shop`,
      account_link: `${base}/account`,
      ...opts.vars,
    }
    for (const k of ['admin_link', 'link', 'order_link', 'cart_link', 'reset_link', 'subscriptions_link']) {
      if (vars[k] && vars[k].startsWith('/')) vars[k] = base + vars[k]
    }
    const subject = renderTemplate(custom?.subject || def.subject, vars, false).slice(0, 250)
    const heading = renderTemplate(custom?.heading || def.heading, vars, true)
    const body = paragraphs(renderTemplate(custom?.body || def.body, vars, true))
    const footer = settings.emailFooter ? escapeHtml(settings.emailFooter) : escapeHtml(siteTitle)
    await payload.sendEmail({
      to,
      subject,
      html: wrap(heading, body, footer, siteTitle),
      ...(opts.attachments?.length ? { attachments: opts.attachments } : {}),
    })
    return true
  } catch (err) {
    payload.logger.error({ err, event }, 'Store email could not be sent')
    return false
  }
}
