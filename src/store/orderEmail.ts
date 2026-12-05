import type { Payload, PayloadRequest } from 'payload'

import { getServerSideURL } from '@/utilities/getURL'
import { formatMoney } from './engine/money'
import { escapeHtml, sendStoreEmail } from './email/send'
import { getStoreSettings } from './settings'
import { orderPdf } from './invoice'

type Doc = Record<string, unknown>

const PAYMENT_NAMES: Record<string, string> = {
  stripe: 'Card',
  paypal: 'PayPal',
  bank: 'Bank transfer',
  cod: 'Cash on delivery',
  free: 'Gift card / points',
  manual: 'Other',
}

/** The items and totals of an order as a small HTML table for emails (all values escaped). */
export function orderSummaryHtml(order: Doc): string {
  const cur = String(order.currency || 'EUR')
  const money = (v: unknown) => escapeHtml(formatMoney(Number(v || 0), cur))
  const rows = ((order.items || []) as unknown as Doc[])
    .map((i) => {
      const opts = ((i.options as { label?: string; value?: string }[]) || [])
        .map((o) => `<br><span style="color:#71717a;font-size:13px">${escapeHtml(String(o.label))}: ${escapeHtml(String(o.value))}</span>`)
        .join('')
      return `<tr><td style="padding:6px 0;border-bottom:1px solid #eee">${escapeHtml(String(i.title || ''))} × ${Number(i.quantity || 1)}${opts}</td><td style="padding:6px 0;border-bottom:1px solid #eee;text-align:right">${money(i.total)}</td></tr>`
    })
    .join('')
  const line = (label: string, value: string, strong = false) =>
    `<tr><td style="padding:4px 0;${strong ? 'font-weight:700' : ''}">${escapeHtml(label)}</td><td style="padding:4px 0;text-align:right;${strong ? 'font-weight:700' : ''}">${value}</td></tr>`
  let totals = line('Subtotal', money(order.subtotal))
  if (Number(order.discountTotal)) totals += line('Discount', `-${money(order.discountTotal)}`)
  const ship = order.shippingMethod as unknown as Doc | undefined
  if (ship?.title) totals += line(`Shipping: ${ship.title}`, money(order.shippingTotal))
  if (Number(order.feeTotal)) totals += line('Fees', money(order.feeTotal))
  if (Number(order.taxTotal)) totals += line(order.pricesIncludeTax ? 'Includes tax' : 'Tax', money(order.taxTotal))
  if (Number(order.giftCardTotal)) totals += line('Gift card', `-${money(order.giftCardTotal)}`)
  if (Number(order.pointsTotal)) totals += line('Reward points', `-${money(order.pointsTotal)}`)
  totals += line('Total', money(order.amount), true)
  return `<table style="width:100%;border-collapse:collapse;font-size:14px">${rows}${totals}</table>`
}

/** Everything an order email can use as {{placeholders}}. */
export async function orderEmailVars(payload: Payload, order: Doc, extra: Record<string, string> = {}): Promise<Record<string, string>> {
  const s = await getStoreSettings(payload)
  const billing = (order.billingAddress || {}) as unknown as Doc
  const name = String(order.customerName || [billing.firstName, billing.lastName].filter(Boolean).join(' ') || 'there')
  const site = getServerSideURL()
  const method = String(order.paymentMethod || '')
  let instructions = ''
  if (method === 'bank' && order.paymentStatus !== 'paid') instructions = `${s.bankInstructions || ''}\n\n${s.bankDetails || ''}\n\nReference: ${order.orderNumber}`
  if (method === 'cod') instructions = s.codInstructions || ''
  const tracking = [order.trackingCarrier, order.trackingNumber, order.trackingUrl].filter(Boolean).join(' ')
  const grants = await payload
    .find({ collection: 'download-grants', where: { order: { equals: order.id } }, depth: 0, pagination: false, overrideAccess: true })
    .catch(() => ({ docs: [] }))
  const downloads = (grants.docs as unknown as Doc[]).length
    ? `<ul>${(grants.docs as unknown as Doc[])
        .map((g) => `<li><a href="${site}/api/store/download/${encodeURIComponent(String(g.token))}">${escapeHtml(String(g.name))}</a></li>`)
        .join('')}</ul>`
    : ''
  return {
    customer_name: name,
    customer_email: String(order.customerEmail || ''),
    order_number: String(order.orderNumber || order.id),
    order_total: formatMoney(Number(order.amount || 0), String(order.currency || 'EUR')),
    order_summary: orderSummaryHtml(order),
    order_link: `${site}/order/${order.id}?key=${encodeURIComponent(String(order.accessToken || ''))}`,
    admin_link: `${site}/admin/collections/orders/${order.id}`,
    payment_method: PAYMENT_NAMES[method] || method,
    payment_instructions: instructions,
    tracking: tracking || 'not available yet',
    downloads,
    ...extra,
  }
}

/** Order confirmation to the customer (with the PDF invoice) and the new order email to the shop. */
export async function sendOrderConfirmation(payload: Payload, order: Doc, req?: PayloadRequest, opts: { adminCopy?: boolean } = {}) {
  const s = await getStoreSettings(payload)
  // The access token is not readable through normal reads; fetch it for the link.
  const full = (await payload.findByID({ collection: 'orders', id: order.id as number, depth: 0, overrideAccess: true, req, showHiddenFields: true }).catch(() => order)) as unknown as Doc
  const vars = await orderEmailVars(payload, full)
  const attachments: { filename: string; content: Buffer; contentType: string }[] = []
  if (s.attachInvoice !== false && full.invoiceNumber) {
    let siteTitle = 'Shop'
    try {
      siteTitle = ((await payload.findGlobal({ slug: 'site-settings', depth: 0, overrideAccess: true })) as { siteTitle?: string }).siteTitle || siteTitle
    } catch {
      /* default */
    }
    const pdf = await orderPdf(full, s, siteTitle, 'invoice')
    attachments.push({ filename: `invoice-${full.invoiceNumber}.pdf`, content: Buffer.from(pdf), contentType: 'application/pdf' })
  }
  if (full.customerEmail) await sendStoreEmail(payload, 'order_received', { to: String(full.customerEmail), vars, attachments, req })
  if (opts.adminCopy !== false) await sendStoreEmail(payload, 'new_order', { to: 'admin', vars, req })
}
