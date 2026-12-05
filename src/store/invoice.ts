import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from 'pdf-lib'

import { formatMoney } from './engine/money'
import { countryName } from './fields'
import type { StoreSettingsData } from './settings'

type Doc = Record<string, unknown>

/** pdf-lib's built-in fonts only know Western characters: anything else becomes "?". */
const WIN_ANSI_EXTRA = '€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ'
const safe = (text: unknown) =>
  String(text ?? '')
    .replace(/[\r\t]/g, ' ')
    .split('')
    .map((ch) => {
      const c = ch.charCodeAt(0)
      return (c >= 32 && c <= 126) || (c >= 160 && c <= 255) || WIN_ANSI_EXTRA.includes(ch) || ch === '\n' ? ch : '?'
    })
    .join('')

const addressLines = (a: Doc | undefined | null): string[] => {
  if (!a) return []
  const name = [a.firstName, a.lastName].filter(Boolean).join(' ')
  return [
    name,
    a.company,
    a.addressLine1,
    a.addressLine2,
    [a.city, a.state, a.postalCode].filter(Boolean).join(' '),
    a.country ? countryName(String(a.country)) : '',
    a.phone,
  ]
    .map((l) => safe(l || ''))
    .filter(Boolean)
}

type Ctx = { page: PDFPage; font: PDFFont; bold: PDFFont; y: number; doc: PDFDocument }

function text(ctx: Ctx, value: string, x: number, size = 10, opts: { bold?: boolean; right?: number; color?: number } = {}) {
  const f = opts.bold ? ctx.bold : ctx.font
  const s = safe(value)
  const w = f.widthOfTextAtSize(s, size)
  const drawX = opts.right !== undefined ? opts.right - w : x
  ctx.page.drawText(s, { x: drawX, y: ctx.y, size, font: f, color: rgb(opts.color ?? 0.1, opts.color ?? 0.1, opts.color ?? 0.12) })
}

function wrap(font: PDFFont, value: string, size: number, width: number): string[] {
  const words = safe(value).split(/\s+/)
  const out: string[] = []
  let line = ''
  for (const w of words) {
    const tryLine = line ? `${line} ${w}` : w
    if (font.widthOfTextAtSize(tryLine, size) > width && line) {
      out.push(line)
      line = w
    } else line = tryLine
  }
  if (line) out.push(line)
  return out
}

function newPageIfNeeded(ctx: Ctx, need = 40) {
  if (ctx.y > need + 40) return
  ctx.page = ctx.doc.addPage([595.28, 841.89])
  ctx.y = 800
}

/**
 * The PDF invoice (with VAT) or packing slip for an order.
 * kind 'invoice' shows prices and taxes; 'packing' shows only what to pack.
 */
export async function orderPdf(order: Doc, s: StoreSettingsData, siteTitle: string, kind: 'invoice' | 'packing'): Promise<Uint8Array> {
  const doc = await PDFDocument.create()
  const font = await doc.embedFont(StandardFonts.Helvetica)
  const bold = await doc.embedFont(StandardFonts.HelveticaBold)
  const ctx: Ctx = { doc, page: doc.addPage([595.28, 841.89]), font, bold, y: 790 }
  const L = 50
  const R = 545
  const cur = String(order.currency || s.baseCurrency || 'EUR')
  const money = (v: unknown) => formatMoney(Number(v || 0), cur)

  // Header: the shop on the left, the document on the right.
  text(ctx, s.invoiceCompany || siteTitle, L, 16, { bold: true })
  text(ctx, kind === 'invoice' ? 'INVOICE' : 'PACKING SLIP', L, 16, { bold: true, right: R })
  ctx.y -= 18
  const shopLines = (s.storeAddress || '').split(/\r?\n/).filter(Boolean)
  const meta: [string, string][] =
    kind === 'invoice'
      ? [
          ['Invoice', String(order.invoiceNumber || '-')],
          ['Date', new Date(String(order.invoiceDate || order.createdAt || Date.now())).toLocaleDateString('en-GB')],
          ['Order', String(order.orderNumber || order.id)],
        ]
      : [
          ['Order', String(order.orderNumber || order.id)],
          ['Date', new Date(String(order.createdAt || Date.now())).toLocaleDateString('en-GB')],
          ['Shipping', String((order.shippingMethod as unknown as Doc | undefined)?.title || '-')],
        ]
  const rows = Math.max(shopLines.length + (s.vatNumber ? 1 : 0), meta.length)
  for (let i = 0; i < rows; i++) {
    if (shopLines[i]) text(ctx, shopLines[i], L, 9, { color: 0.35 })
    else if (i === shopLines.length && s.vatNumber) text(ctx, `VAT: ${s.vatNumber}`, L, 9, { color: 0.35 })
    if (meta[i]) {
      text(ctx, `${meta[i][0]}:`, 380, 9, { color: 0.35 })
      text(ctx, meta[i][1], 0, 9, { right: R })
    }
    ctx.y -= 13
  }

  // Addresses
  ctx.y -= 16
  const billing = addressLines(order.billingAddress as unknown as Doc)
  const shipping = addressLines(order.shippingAddress as unknown as Doc)
  text(ctx, kind === 'invoice' ? 'Bill to' : 'Ship to', L, 10, { bold: true })
  if (kind === 'invoice' && shipping.length) text(ctx, 'Ship to', 300, 10, { bold: true })
  ctx.y -= 14
  const left = kind === 'invoice' ? billing : shipping.length ? shipping : billing
  const right = kind === 'invoice' ? shipping : []
  const email = safe(order.customerEmail || '')
  for (let i = 0; i < Math.max(left.length + 1, right.length); i++) {
    const l = i < left.length ? left[i] : i === left.length ? email : ''
    if (l) text(ctx, l, L, 9)
    if (right[i]) text(ctx, right[i], 300, 9)
    ctx.y -= 12
  }

  // Items
  ctx.y -= 16
  ctx.page.drawRectangle({ x: L - 6, y: ctx.y - 5, width: R - L + 12, height: 18, color: rgb(0.95, 0.95, 0.97) })
  text(ctx, 'Item', L, 9, { bold: true })
  text(ctx, 'Qty', 0, 9, { bold: true, right: kind === 'invoice' ? 340 : R })
  if (kind === 'invoice') {
    text(ctx, 'Price', 0, 9, { bold: true, right: 410 })
    text(ctx, 'Tax', 0, 9, { bold: true, right: 470 })
    text(ctx, 'Total', 0, 9, { bold: true, right: R })
  }
  ctx.y -= 20
  for (const item of (order.items || []) as unknown as Doc[]) {
    newPageIfNeeded(ctx, 60)
    const titleLines = wrap(font, String(item.title || 'Item'), 9, kind === 'invoice' ? 250 : 420)
    text(ctx, titleLines[0] || '', L, 9)
    text(ctx, String(item.quantity || 1), 0, 9, { right: kind === 'invoice' ? 340 : R })
    if (kind === 'invoice') {
      text(ctx, money(item.unitPrice), 0, 9, { right: 410 })
      text(ctx, money(item.tax), 0, 9, { right: 470 })
      text(ctx, money(item.total), 0, 9, { right: R })
    }
    ctx.y -= 12
    for (const extra of titleLines.slice(1)) {
      text(ctx, extra, L, 9)
      ctx.y -= 12
    }
    const meta2 = [item.sku ? `SKU ${item.sku}` : '', ...((item.options as { label?: string; value?: string }[]) || []).map((o) => `${o.label}: ${o.value}`)].filter(Boolean)
    for (const m of meta2) {
      text(ctx, m, L + 8, 8, { color: 0.45 })
      ctx.y -= 11
    }
    ctx.y -= 4
  }

  if (kind === 'invoice') {
    ctx.y -= 8
    ctx.page.drawLine({ start: { x: 320, y: ctx.y + 8 }, end: { x: R, y: ctx.y + 8 }, thickness: 0.5, color: rgb(0.8, 0.8, 0.82) })
    const totals: [string, string, boolean?][] = [['Subtotal', money(order.subtotal)]]
    if (Number(order.discountTotal)) totals.push(['Discount', `-${money(order.discountTotal)}`])
    if (order.shippingMethod && (order.shippingMethod as unknown as Doc).title) totals.push([`Shipping (${(order.shippingMethod as unknown as Doc).title})`, money(order.shippingTotal)])
    if (Number(order.feeTotal)) totals.push(['Fees', money(order.feeTotal)])
    for (const t of (order.taxLines || []) as unknown as Doc[]) totals.push([`${t.name} ${t.rate}%${order.pricesIncludeTax ? ' (included)' : ''}`, money(t.amount)])
    if (!(order.taxLines as unknown as Doc[] | undefined)?.length && Number(order.taxTotal)) totals.push(['Tax', money(order.taxTotal)])
    const grand = Number(order.amount || 0) + Number(order.giftCardTotal || 0) + Number(order.pointsTotal || 0)
    totals.push(['Total', money(grand), true])
    if (Number(order.giftCardTotal)) totals.push(['Paid with gift card', `-${money(order.giftCardTotal)}`])
    if (Number(order.pointsTotal)) totals.push(['Paid with points', `-${money(order.pointsTotal)}`])
    if (Number(order.refundedTotal)) totals.push(['Refunded', `-${money(order.refundedTotal)}`])
    for (const [label, value, strong] of totals) {
      newPageIfNeeded(ctx)
      text(ctx, label, 320, 9, { bold: strong })
      text(ctx, value, 0, 9, { bold: strong, right: R })
      ctx.y -= 14
    }
    ctx.y -= 10
    const method = String(order.paymentMethod || '')
    const paid = order.paymentStatus === 'paid' || order.paymentStatus === 'partially_refunded'
    text(ctx, `Payment: ${method || '-'}${paid ? ' (paid)' : ''}`, L, 9, { color: 0.35 })
    ctx.y -= 14
  }

  if (kind === 'packing' && order.customerNote) {
    ctx.y -= 10
    text(ctx, 'Customer note', L, 9, { bold: true })
    ctx.y -= 12
    for (const l of wrap(font, String(order.customerNote), 9, R - L)) {
      text(ctx, l, L, 9)
      ctx.y -= 12
    }
  }

  if (kind === 'invoice' && s.invoiceFooter) {
    ctx.y = Math.min(ctx.y, 80)
    for (const l of wrap(font, s.invoiceFooter, 8, R - L)) {
      text(ctx, l, L, 8, { color: 0.45 })
      ctx.y -= 10
    }
  }
  return doc.save()
}
