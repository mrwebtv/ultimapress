import crypto from 'crypto'
import type { CollectionAfterChangeHook, CollectionBeforeChangeHook, Payload, PayloadRequest } from 'payload'
import { APIError } from 'payload'

import { isShopStaff } from './access'
import { adjustStock } from './stock'
import { sendStoreEmail } from './email/send'
import { formatMoney, currencyInfo } from './engine/money'
import { getStoreSettings } from './settings'
import { buildQuote } from './quote'
import { orderEmailVars } from './orderEmail'
import { randomCode } from './collections/shop'

type Doc = Record<string, unknown>
type ID = number | string

const idOf = (v: unknown): ID => (v && typeof v === 'object' ? (v as { id: ID }).id : (v as ID))

/** Statuses where the order counts as paid: stock goes down, downloads open, points are earned. */
export const PAID_STATUSES = ['processing', 'shipped', 'completed']
const REVERSED_STATUSES = ['cancelled', 'failed', 'refunded']

const STATUS_EMAIL: Record<string, Parameters<typeof sendStoreEmail>[1]> = {
  processing: 'order_processing',
  on_hold: 'order_on_hold',
  shipped: 'order_shipped',
  completed: 'order_completed',
  cancelled: 'order_cancelled',
  refunded: 'order_refunded',
}

/** Gives the next number from Store settings and moves the counter on. */
async function nextNumber(payload: Payload, field: 'nextOrderNumber' | 'nextInvoiceNumber', req?: PayloadRequest): Promise<number> {
  const s = (await payload.findGlobal({ slug: 'store-settings', depth: 0, overrideAccess: true, req })) as unknown as Doc
  const n = Number(s[field] || (field === 'nextOrderNumber' ? 1001 : 1))
  await payload.updateGlobal({ slug: 'store-settings', data: { [field]: n + 1 } as never, overrideAccess: true, req, context: { disableRevalidate: true } })
  return n
}

export async function assignOrderNumber(payload: Payload, req?: PayloadRequest) {
  const s = await getStoreSettings(payload)
  const n = await nextNumber(payload, 'nextOrderNumber', req)
  return `${s.orderNumberPrefix || ''}${n}`
}

export async function assignInvoiceNumber(payload: Payload, req?: PayloadRequest) {
  const s = await getStoreSettings(payload)
  const n = await nextNumber(payload, 'nextInvoiceNumber', req)
  return `${s.invoicePrefix ?? 'INV-'}${String(n).padStart(5, '0')}`
}

export const orderBeforeChange: CollectionBeforeChangeHook = async ({ data, originalDoc, operation, req, context }) => {
  if (operation === 'create' && !data.orderNumber) data.orderNumber = await assignOrderNumber(req.payload, req)

  // A custom status decides the built-in status it behaves like.
  const customId = data.customStatus ? idOf(data.customStatus) : null
  if (customId && customId !== (originalDoc?.customStatus ? idOf(originalDoc.customStatus) : null)) {
    const custom = (await req.payload.findByID({ collection: 'order-statuses', id: customId, depth: 0, overrideAccess: true, req }).catch(() => null)) as unknown as Doc | null
    if (custom?.behavesLike) data.status = custom.behavesLike
  }

  // Orders made by hand: prices and totals from the products.
  if (data.recalculate && !context.orderEffects) {
    if (!isShopStaff(req.user)) throw new APIError('Not allowed', 403)
    const items = (data.items || []) as unknown as Doc[]
    let customer: Doc | null = null
    if (data.customer) customer = (await req.payload.findByID({ collection: 'customers', id: idOf(data.customer), depth: 0, overrideAccess: true, req }).catch(() => null)) as unknown as Doc | null
    const ship = (data.shippingAddress || {}) as unknown as Doc
    const bill = (data.billingAddress || {}) as unknown as Doc
    const quote = await buildQuote(req.payload, {
      items: items.map((i, n) => ({
        id: String(i.id || n),
        product: idOf(i.product),
        variant: i.variant ? idOf(i.variant) : null,
        quantity: Number(i.quantity || 1),
        options: [],
      })),
      currency: (data.currency as string) || null,
      customer,
      email: (data.customerEmail as string) || (customer?.email as string) || null,
      shippingAddress: ship.country ? { country: ship.country as string, region: (ship.state as string) || null, postcode: (ship.postalCode as string) || null } : null,
      billingAddress: bill.country ? { country: bill.country as string, region: (bill.state as string) || null, postcode: (bill.postalCode as string) || null } : null,
      shippingRateId: ((data.shippingMethod as unknown as Doc)?.id as string) || null,
      couponCodes: ((data.coupons as unknown as Doc[]) || []).map((c) => String(c.code || '')),
      req,
    })
    data.items = quote.lines.map((l) => ({
      id: l.id.length === 24 ? l.id : undefined,
      product: l.productId,
      variant: l.variantId,
      title: l.variantTitle ? `${l.title} – ${l.variantTitle}` : l.title,
      sku: l.sku,
      quantity: l.quantity,
      unitPrice: l.unitPrice,
      discount: l.discount,
      tax: l.tax,
      total: l.total - l.discount,
      options: l.options,
      taxClass: l.taxClass,
      shippable: l.shippable,
      currency: quote.currency.code,
    }))
    data.currency = quote.currency.code
    data.exchangeRate = quote.rate
    data.subtotal = quote.totals.subtotal
    data.discountTotal = quote.totals.discount
    data.shippingTotal = quote.totals.shipping
    data.shippingTax = quote.totals.shippingTax
    data.taxTotal = quote.totals.tax
    data.feeTotal = quote.totals.fees
    data.amount = quote.totals.totalBeforePayments
    data.pricesIncludeTax = quote.pricesIncludeTax
    data.taxLines = quote.totals.taxLines.map((t) => ({ name: t.name, rate: t.rate, amount: t.amount }))
    data.coupons = quote.coupons.map((c) => ({ code: c.code, amount: c.amount, coupon: c.id }))
    if (quote.shipping) data.shippingMethod = { id: quote.shipping.id, title: quote.shipping.title, type: quote.shipping.type, pickupAddress: quote.shipping.pickupAddress }
    if (!data.customerEmail && customer?.email) data.customerEmail = customer.email
    data.recalculate = false
  }

  // Notes: who wrote them and when.
  const who = (req.user as { name?: string; email?: string } | null) || null
  for (const n of (data.notes || []) as unknown as Doc[]) {
    if (!n.date) n.date = new Date().toISOString()
    if (!n.author) n.author = who?.name || who?.email || 'Shop'
  }

  // Marked paid when moved to a paid status by hand (bank transfers, cash on delivery).
  if (PAID_STATUSES.includes(String(data.status)) && (data.paymentStatus || 'unpaid') === 'unpaid') {
    if (data.paymentMethod !== 'cod' || data.status === 'completed') {
      data.paymentStatus = 'paid'
      data.paidAt ||= new Date().toISOString()
    }
  }
  return data
}

/** Takes stock, opens downloads, issues gift cards, adds points: once, when the order is paid. */
async function onPaid(payload: Payload, order: Doc, req: PayloadRequest): Promise<Doc> {
  const flags: Doc = {}
  const items = (order.items || []) as unknown as Doc[]
  const s = await getStoreSettings(payload)

  if (!order.stockReduced) {
    for (const item of items) {
      if (!item.product) continue
      const qty = Number(item.quantity || 0)
      const product = (await payload.findByID({ collection: 'products', id: idOf(item.product), depth: 0, overrideAccess: true, req }).catch(() => null)) as unknown as Doc | null
      if (!product) continue
      await adjustStock(payload, { product: product.id as ID, variant: item.variant ? idOf(item.variant) : null, change: -qty, reason: 'order', order: order.id as ID, req })
      if (product.productType === 'bundle') {
        for (const b of (product.bundleItems as unknown as Doc[]) || []) {
          await adjustStock(payload, {
            product: idOf(b.product),
            variant: b.variant ? idOf(b.variant) : null,
            change: -qty * Number(b.quantity || 1),
            reason: 'order',
            order: order.id as ID,
            note: `In bundle ${product.title}`,
            req,
          })
        }
      }
    }
    flags.stockReduced = true
  }

  if (!order.salesCounted) {
    for (const item of items) {
      if (!item.product) continue
      const p = (await payload.findByID({ collection: 'products', id: idOf(item.product), depth: 0, overrideAccess: true, req }).catch(() => null)) as unknown as Doc | null
      if (p) await payload.update({ collection: 'products', id: p.id as ID, data: { totalSales: Number(p.totalSales || 0) + Number(item.quantity || 0) }, overrideAccess: true, req, context: { skipProductSummary: true, disableRevalidate: true } })
    }
    flags.salesCounted = true
  }

  if (!order.couponsCounted) {
    for (const c of (order.coupons || []) as unknown as Doc[]) {
      if (!c.coupon) continue
      const coupon = (await payload.findByID({ collection: 'coupons', id: idOf(c.coupon), depth: 0, overrideAccess: true, req }).catch(() => null)) as unknown as Doc | null
      if (coupon) await payload.update({ collection: 'coupons', id: coupon.id as ID, data: { usageCount: Number(coupon.usageCount || 0) + 1 }, overrideAccess: true, req })
    }
    flags.couponsCounted = true
  }

  if (!order.downloadsGranted) {
    for (const item of items) {
      if (!item.product) continue
      const product = (await payload.findByID({ collection: 'products', id: idOf(item.product), depth: 0, overrideAccess: true, req }).catch(() => null)) as unknown as Doc | null
      if (!product || product.productType !== 'digital') continue
      const days = Number(product.downloadExpiryDays || 0)
      for (const d of (product.downloads as unknown as Doc[]) || []) {
        await payload.create({
          collection: 'download-grants',
          overrideAccess: true,
          req,
          data: {
            name: `${product.title}: ${d.name}`,
            order: order.id as number,
            product: product.id as number,
            file: idOf(d.file) as number,
            customer: order.customer ? (idOf(order.customer) as number) : undefined,
            customerEmail: order.customerEmail as string,
            token: crypto.randomBytes(24).toString('hex'),
            downloadLimit: (product.downloadLimit as number) || undefined,
            expiresAt: days ? new Date(Date.now() + days * 86400_000).toISOString() : undefined,
          },
        })
      }
    }
    flags.downloadsGranted = true
  }

  if (!order.giftCardsIssued) {
    const cur = currencyInfo(order.currency as string)
    const rate = Number(order.exchangeRate || 1)
    for (const item of items) {
      if (!item.product) continue
      const product = (await payload.findByID({ collection: 'products', id: idOf(item.product), depth: 0, overrideAccess: true, req }).catch(() => null)) as unknown as Doc | null
      if (!product?.isGiftCard) continue
      const options = (item.options || []) as { label?: string; value?: string }[]
      const recipient = options.find((o) => /@/.test(o.value || '') && /mail|recipient|to/i.test(o.label || ''))?.value
      const message = options.find((o) => /message/i.test(o.label || ''))?.value
      const amountBase = Math.round(((Number(item.unitPrice || 0) / 10 ** cur.decimals) / rate) * 100) / 100
      for (let i = 0; i < Number(item.quantity || 1); i++) {
        await payload.create({
          collection: 'gift-cards',
          overrideAccess: true,
          req,
          data: {
            code: randomCode(),
            initialAmount: amountBase,
            balance: amountBase,
            recipientEmail: recipient || (order.customerEmail as string),
            senderName: (order.customerName as string) || undefined,
            message: message || undefined,
            order: order.id as number,
            sendNow: true,
          },
        })
      }
    }
    flags.giftCardsIssued = true
  }

  if (!order.pointsAwarded && s.rewardsEnabled && order.customer && Number(order.pointsEarned || 0) > 0) {
    await payload.create({
      collection: 'reward-transactions',
      overrideAccess: true,
      req,
      data: { customer: idOf(order.customer) as number, points: Number(order.pointsEarned), reason: `Order ${order.orderNumber}`, order: order.id as number },
    })
    flags.pointsAwarded = true
  }

  if (!order.invoiceNumber) {
    flags.invoiceNumber = await assignInvoiceNumber(payload, req)
    flags.invoiceDate = new Date().toISOString()
  }
  return flags
}

/** Cancelled, failed or refunded: stock back, gift card balance and points back. */
async function onReversed(payload: Payload, order: Doc, req: PayloadRequest, restock: boolean): Promise<Doc> {
  const flags: Doc = {}
  if (order.stockReduced && restock) {
    for (const item of (order.items || []) as unknown as Doc[]) {
      if (!item.product) continue
      const qty = Number(item.quantity || 0) - Number(item.refundedQty || 0)
      if (qty <= 0) continue
      const product = (await payload.findByID({ collection: 'products', id: idOf(item.product), depth: 0, overrideAccess: true, req }).catch(() => null)) as unknown as Doc | null
      const reason = order.status === 'refunded' ? 'refund' : 'cancelled'
      await adjustStock(payload, { product: idOf(item.product), variant: item.variant ? idOf(item.variant) : null, change: qty, reason, order: order.id as ID, req })
      if (product?.productType === 'bundle') {
        for (const b of (product.bundleItems as unknown as Doc[]) || []) {
          await adjustStock(payload, { product: idOf(b.product), variant: b.variant ? idOf(b.variant) : null, change: qty * Number(b.quantity || 1), reason, order: order.id as ID, req })
        }
      }
    }
    flags.stockReduced = false
  }
  if (order.couponsCounted) {
    for (const c of (order.coupons || []) as unknown as Doc[]) {
      if (!c.coupon) continue
      const coupon = (await payload.findByID({ collection: 'coupons', id: idOf(c.coupon), depth: 0, overrideAccess: true, req }).catch(() => null)) as unknown as Doc | null
      if (coupon) await payload.update({ collection: 'coupons', id: coupon.id as ID, data: { usageCount: Math.max(0, Number(coupon.usageCount || 0) - 1) }, overrideAccess: true, req })
    }
    flags.couponsCounted = false
  }
  if (!order.balancesReturned) {
    const cur = currencyInfo(order.currency as string)
    const rate = Number(order.exchangeRate || 1)
    for (const g of (order.giftCards || []) as unknown as Doc[]) {
      if (!g.card) continue
      const card = (await payload.findByID({ collection: 'gift-cards', id: idOf(g.card), depth: 0, overrideAccess: true, req }).catch(() => null)) as unknown as Doc | null
      if (!card) continue
      const back = Math.round(((Number(g.amount || 0) / 10 ** cur.decimals) / rate) * 100) / 100
      await payload.update({ collection: 'gift-cards', id: card.id as ID, data: {
          balance: Math.round((Number(card.balance || 0) + back) * 100) / 100,
          usage: [...((card.usage as unknown[]) || []), { note: `Order ${order.orderNumber} ${order.status}`, amount: back, date: new Date().toISOString() }].slice(-200),
        } as never,
        overrideAccess: true,
        req,
      })
    }
    if (order.customer && Number(order.pointsUsed || 0) > 0) {
      await payload.create({ collection: 'reward-transactions', overrideAccess: true, req, data: { customer: idOf(order.customer) as number, points: Number(order.pointsUsed), reason: `Order ${order.orderNumber} ${order.status}`, order: order.id as number } })
    }
    if (order.pointsAwarded && order.customer) {
      await payload.create({ collection: 'reward-transactions', overrideAccess: true, req, data: { customer: idOf(order.customer) as number, points: -Number(order.pointsEarned || 0), reason: `Order ${order.orderNumber} ${order.status}`, order: order.id as number } })
      flags.pointsAwarded = false
    }
    flags.balancesReturned = true
  }
  return flags
}

export const orderAfterChange: CollectionAfterChangeHook = async ({ doc, previousDoc, operation, req, context }) => {
  if (context.orderEffects) return doc
  const payload = req.payload
  const status = String(doc.status)
  const before = operation === 'create' ? null : String(previousDoc?.status)
  let flags: Doc = {}

  if (status !== before) {
    if (PAID_STATUSES.includes(status)) {
      flags = { ...flags, ...(await onPaid(payload, doc, req)) }
      // Subscriptions and memberships from this order, or a paid renewal.
      const { afterOrderPaid } = await import('./subscriptions/engine')
      flags = { ...flags, ...(await afterOrderPaid(payload, { ...doc, ...flags }, req)) }
    }
    if (REVERSED_STATUSES.includes(status) && before !== null) {
      // A refund made with the Refund button has already put back what it should.
      flags = { ...flags, ...(await onReversed(payload, doc, req, !context.refundHandled)) }
      if (status === 'refunded' && !context.refundHandled) flags.paymentStatus = 'refunded'
    }
  }

  // Notes for the customer
  const notes = ((doc.notes || []) as unknown as Doc[]).map((n) => ({ ...n }))
  let notesChanged = false
  for (const n of notes) {
    if (n.customerVisible && !n.sent && doc.customerEmail) {
      const vars = await orderEmailVars(payload, doc, { note: String(n.note || '') })
      await sendStoreEmail(payload, 'customer_note', { to: String(doc.customerEmail), vars, req })
      n.sent = true
      notesChanged = true
    }
  }
  if (notesChanged) flags.notes = notes

  if (Object.keys(flags).length) {
    await payload.update({ collection: 'orders', id: doc.id, data: flags as never, overrideAccess: true, req, context: { orderEffects: true } })
    Object.assign(doc, flags)
  }

  // Emails for status changes (the confirmation at checkout is sent by the checkout itself).
  if (status !== before && before !== null && doc.customerEmail && !context.silent) {
    const custom = doc.customStatus
      ? ((await payload.findByID({ collection: 'order-statuses', id: idOf(doc.customStatus), depth: 0, overrideAccess: true, req }).catch(() => null)) as unknown as Doc | null)
      : null
    if (custom?.notifyCustomer) {
      const vars = await orderEmailVars(payload, doc, { note: String(custom.message || `Your order is now: ${custom.title}`) })
      await sendStoreEmail(payload, 'customer_note', { to: String(doc.customerEmail), vars, req })
    } else if (STATUS_EMAIL[status] && !(status === 'refunded' && context.refundHandled)) {
      const vars = await orderEmailVars(payload, doc, {
        refund_amount: formatMoney(Number(doc.refundedTotal || doc.amount || 0), doc.currency as string),
      })
      await sendStoreEmail(payload, STATUS_EMAIL[status], { to: String(doc.customerEmail), vars, req })
    }
    if (status === 'failed') {
      await sendStoreEmail(payload, 'order_failed', { to: 'admin', vars: await orderEmailVars(payload, doc), req })
    }
  }

  // Orders made by hand: send the confirmation if asked.
  if (doc.emailCustomer && doc.customerEmail) {
    const { sendOrderConfirmation } = await import('./orderEmail')
    await sendOrderConfirmation(payload, doc, req, { adminCopy: false })
    await payload.update({ collection: 'orders', id: doc.id, data: { emailCustomer: false }, overrideAccess: true, req, context: { orderEffects: true } })
  }
  return doc
}
