import type { Payload, PayloadRequest } from 'payload'

import { adjustStock } from './stock'
import { currencyInfo, formatMoney } from './engine/money'
import { getStoreSettings } from './settings'
import { paypalRefund, stripeRefund } from './payments'
import { orderEmailVars } from './orderEmail'
import { sendStoreEmail } from './email/send'

type Doc = Record<string, unknown>
type ID = number | string
const idOf = (v: unknown): ID => (v && typeof v === 'object' ? (v as { id: ID }).id : (v as ID))

export type RefundInput = {
  amount: number
  items: { itemId: string; quantity: number }[]
  restock: boolean
  reason: string
  /** Send the money back through Stripe or PayPal (otherwise it is only recorded) */
  viaGateway: boolean
  user?: Doc | null
}

/**
 * A partial or full refund: money back (through Stripe/PayPal or recorded only),
 * items back in stock if asked, the order updated and the customer emailed.
 */
export async function refundOrder(payload: Payload, orderId: ID, input: RefundInput, req?: PayloadRequest) {
  const order = (await payload.findByID({ collection: 'orders', id: orderId, depth: 0, overrideAccess: true, req })) as unknown as Doc
  const paid = Number(order.amount || 0)
  const already = Number(order.refundedTotal || 0)
  const amount = Math.round(input.amount)
  if (!(amount > 0)) throw new Error('Enter an amount to refund.')
  if (amount > paid - already) throw new Error('That is more than is left to refund on this order.')
  if (!['paid', 'partially_refunded'].includes(String(order.paymentStatus))) throw new Error('This order has not been paid.')

  const s = await getStoreSettings(payload)
  const cur = currencyInfo(String(order.currency))
  const count = ((order.refunds as unknown[]) || []).length
  const key = `refund-${order.id}-${count + 1}-${amount}`
  let gatewayId = ''
  if (input.viaGateway) {
    if (order.paymentMethod === 'stripe' && order.paymentReference) {
      gatewayId = await stripeRefund(s, String(order.paymentReference), amount, key)
    } else if (order.paymentMethod === 'paypal' && order.paymentReference) {
      gatewayId = await paypalRefund(s, String(order.paymentReference), amount, cur.code, cur.decimals, key)
    } else {
      throw new Error('This order was not paid by card or PayPal: refund it yourself, then record it without "through the payment provider".')
    }
  }

  // Items and stock
  const items = ((order.items as unknown as Doc[]) || []).map((i) => ({ ...i }))
  const restocked: { itemId: string; quantity: number }[] = []
  for (const r of input.items) {
    const line = items.find((i) => i.id === r.itemId)
    if (!line) continue
    const left = Number(line.quantity || 0) - Number(line.refundedQty || 0)
    const qty = Math.max(0, Math.min(left, Math.floor(r.quantity)))
    if (!qty) continue
    line.refundedQty = Number(line.refundedQty || 0) + qty
    if (input.restock && order.stockReduced && line.product) {
      await adjustStock(payload, { product: idOf(line.product), variant: line.variant ? idOf(line.variant) : null, change: qty, reason: 'refund', order: order.id as ID, req })
      restocked.push({ itemId: String(line.id), quantity: qty })
    }
  }

  const refundedTotal = already + amount
  const full = refundedTotal >= paid
  const refunds = [
    ...((order.refunds as unknown as Doc[]) || []),
    {
      amount,
      date: new Date().toISOString(),
      reason: input.reason.slice(0, 500),
      restocked: restocked.length > 0,
      items: input.items,
      gatewayId: gatewayId || undefined,
      by: input.user && (input.user as { collection?: string }).collection === 'users' ? (input.user.id as number) : undefined,
    },
  ]
  const transaction = await payload.create({
    collection: 'transactions',
    overrideAccess: true,
    req,
    data: {
      status: 'refunded',
      kind: 'refund',
      paymentMethod: order.paymentMethod,
      reference: gatewayId || 'recorded by hand',
      amount,
      currency: order.currency,
      order: order.id,
      customer: order.customer ? idOf(order.customer) : undefined,
      customerEmail: order.customerEmail,
    } as never,
  })
  await payload.update({
    collection: 'orders',
    id: order.id as ID,
    overrideAccess: true,
    req,
    context: { refundHandled: true },
    data: {
      items,
      refunds,
      refundedTotal,
      paymentStatus: full ? 'refunded' : 'partially_refunded',
      transactions: [...((order.transactions as unknown[]) || []).map(idOf), transaction.id],
      ...(full ? { status: 'refunded' } : {}),
    } as never,
  })

  if (order.customerEmail) {
    const vars = await orderEmailVars(payload, order, {
      refund_amount: formatMoney(amount, cur.code),
      refund_reason: input.reason ? `Reason: ${input.reason}` : '',
    })
    await sendStoreEmail(payload, 'order_refunded', { to: String(order.customerEmail), vars, req })
  }
  return { refundedTotal, full, gatewayId }
}
