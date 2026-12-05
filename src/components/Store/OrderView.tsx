import Link from 'next/link'
import type { Payload } from 'payload'
import React from 'react'

import { formatMoney } from '@/store/engine/money'
import { getStoreSettings } from '@/store/settings'
import { countryName } from '@/store/fields'

import { OrderButtons } from './OrderButtons'

type Doc = Record<string, unknown>

const STATUS: Record<string, string> = {
  pending: 'Waiting for payment',
  on_hold: 'On hold',
  processing: 'Being prepared',
  shipped: 'Shipped',
  completed: 'Completed',
  cancelled: 'Cancelled',
  refunded: 'Refunded',
  failed: 'Payment failed',
}

function AddressBlock({ title, a }: { title: string; a?: Doc | null }) {
  if (!a || !a.addressLine1) return null
  const lines = [[a.firstName, a.lastName].filter(Boolean).join(' '), a.company, a.addressLine1, a.addressLine2, [a.postalCode, a.city].filter(Boolean).join(' '), a.state, a.country ? countryName(String(a.country)) : '', a.phone].filter(Boolean)
  return (
    <div>
      <h3 className="mb-1 font-semibold">{title}</h3>
      <address className="whitespace-pre-line text-sm not-italic text-muted-foreground">{lines.join('\n')}</address>
    </div>
  )
}

/**
 * One order: what was bought, totals, addresses, how to pay (bank transfer), downloads,
 * tracking, and the buttons the customer can use (invoice, reorder, return).
 */
export async function OrderView({
  payload,
  order,
  accessKey,
  isOwner,
  thankYou = false,
}: {
  payload: Payload
  order: Doc
  accessKey?: string
  isOwner: boolean
  thankYou?: boolean
}) {
  const s = await getStoreSettings(payload)
  const cur = String(order.currency || 'EUR')
  const m = (v: unknown) => formatMoney(Number(v || 0), cur)
  const items = (order.items as Doc[]) || []
  const paid = ['paid', 'partially_refunded', 'refunded'].includes(String(order.paymentStatus))
  const grants = paid
    ? ((await payload.find({ collection: 'download-grants', where: { order: { equals: order.id } }, depth: 0, limit: 100, overrideAccess: true, showHiddenFields: true })).docs as unknown as Doc[])
    : []
  const returns = isOwner ? ((await payload.find({ collection: 'return-requests', where: { order: { equals: order.id } }, depth: 0, limit: 20, overrideAccess: true })).docs as unknown as Doc[]) : []
  const status = String(order.customStatus && typeof order.customStatus === 'object' ? (order.customStatus as Doc).title : STATUS[String(order.status)] || order.status)
  const row = (label: string, v: unknown, minus = false) =>
    Number(v || 0) ? (
      <div className="flex justify-between py-1 text-sm">
        <span className="text-muted-foreground">{label}</span>
        <span>
          {minus ? '−' : ''}
          {m(v)}
        </span>
      </div>
    ) : null
  const invoiceUrl = `/api/store/orders/${order.id}/invoice${accessKey ? `?key=${encodeURIComponent(accessKey)}` : ''}`
  const canReturn = isOwner && ['completed', 'shipped'].includes(String(order.status))

  return (
    <div className="flex flex-col gap-8">
      {thankYou && (
        <div className="rounded-[var(--radius)] border border-border bg-card p-6">
          <h2 className="up-heading text-2xl font-semibold">Thank you for your order!</h2>
          <p className="mt-2 whitespace-pre-line text-muted-foreground">
            {s.thankYouText || `We have sent a confirmation to ${order.customerEmail}.`}
          </p>
        </div>
      )}
      <div className="flex flex-wrap items-baseline justify-between gap-4">
        <div>
          <h1 className="up-heading text-3xl font-semibold">Order {String(order.orderNumber || order.id)}</h1>
          <p className="text-muted-foreground">
            {new Date(String(order.createdAt)).toLocaleDateString()} · {status}
          </p>
        </div>
        <OrderButtons orderId={Number(order.id)} invoiceUrl={order.invoiceNumber ? invoiceUrl : null} canReorder={isOwner} canReturn={canReturn} items={items.map((i) => ({ id: String(i.id), title: String(i.title || ''), quantity: Number(i.quantity || 0) - Number(i.refundedQty || 0) }))} />
      </div>

      {order.paymentMethod === 'bank' && order.paymentStatus === 'unpaid' && order.status !== 'cancelled' && (
        <div className="rounded-[var(--radius)] border border-border bg-card p-6">
          <h2 className="mb-2 font-semibold">How to pay</h2>
          {s.bankInstructions && <p className="mb-3 whitespace-pre-line text-sm">{s.bankInstructions}</p>}
          {s.bankDetails && <pre className="whitespace-pre-wrap rounded-[var(--radius)] bg-muted p-4 text-sm">{s.bankDetails}</pre>}
          <p className="mt-3 text-sm">
            Amount: <strong>{m(order.amount)}</strong> · Reference: <strong>{String(order.orderNumber)}</strong>
          </p>
        </div>
      )}
      {order.paymentMethod === 'cod' && s.codInstructions && order.status !== 'completed' && (
        <p className="whitespace-pre-line rounded-[var(--radius)] border border-border bg-card p-4 text-sm">{s.codInstructions}</p>
      )}
      {Boolean(order.trackingNumber) && (
        <p className="rounded-[var(--radius)] border border-border bg-card p-4 text-sm">
          Tracking: <strong>{String(order.trackingCarrier || '')} {String(order.trackingNumber)}</strong>{' '}
          {typeof order.trackingUrl === 'string' && /^https?:\/\//.test(order.trackingUrl) && (
            <a href={order.trackingUrl} target="_blank" rel="noopener noreferrer" className="up-link underline">
              Track the parcel
            </a>
          )}
        </p>
      )}

      <div className="grid gap-8 lg:grid-cols-[1fr_340px]">
        <div>
          <ul className="divide-y divide-border border-y border-border">
            {items.map((i) => (
              <li key={String(i.id)} className="flex justify-between gap-4 py-4">
                <div>
                  <p className="font-semibold">
                    {Number(i.quantity)} × {String(i.title)}
                  </p>
                  {((i.options as Doc[]) || []).map((o) => (
                    <p key={String(o.label)} className="text-sm text-muted-foreground">
                      {String(o.label)}: {/^\d+:[a-f0-9]{48}$/.test(String(o.value)) ? 'file attached' : String(o.value)}
                    </p>
                  ))}
                  {Number(i.refundedQty) > 0 && <p className="text-sm text-muted-foreground">{Number(i.refundedQty)} refunded</p>}
                </div>
                <span>{m(i.total)}</span>
              </li>
            ))}
          </ul>
          {grants.length > 0 && (
            <section className="mt-8">
              <h2 className="mb-3 text-lg font-semibold">Downloads</h2>
              <ul className="flex flex-col gap-2">
                {grants.map((g) => {
                  const left = g.downloadLimit ? Number(g.downloadLimit) - Number(g.downloadCount || 0) : null
                  const expired = g.expiresAt && new Date(String(g.expiresAt)) < new Date()
                  return (
                    <li key={String(g.id)} className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius)] border border-border p-3 text-sm">
                      <span>{String(g.name)}</span>
                      {expired || left === 0 ? (
                        <span className="text-muted-foreground">{expired ? 'Link expired' : 'No downloads left'}</span>
                      ) : (
                        <a href={`/api/store/download/${g.token}`} className="up-btn !px-4 !py-1.5 text-sm">
                          Download{left !== null ? ` (${left} left)` : ''}
                        </a>
                      )}
                    </li>
                  )
                })}
              </ul>
            </section>
          )}
          {returns.length > 0 && (
            <section className="mt-8">
              <h2 className="mb-3 text-lg font-semibold">Returns</h2>
              {returns.map((r) => (
                <p key={String(r.id)} className="text-sm">
                  Return {String(r.number || r.id)}: {String(r.status)}
                  {r.response ? ` — ${String(r.response)}` : ''}
                </p>
              ))}
            </section>
          )}
        </div>
        <aside className="h-fit rounded-[var(--radius)] border border-border bg-card p-6">
          {row('Subtotal', order.subtotal)}
          {row('Discount', order.discountTotal, true)}
          {order.shippingMethod && typeof order.shippingMethod === 'object' && (order.shippingMethod as Doc).title ? (
            <div className="flex justify-between py-1 text-sm">
              <span className="text-muted-foreground">Delivery: {String((order.shippingMethod as Doc).title)}</span>
              <span>{m(order.shippingTotal)}</span>
            </div>
          ) : (
            row('Delivery', order.shippingTotal)
          )}
          {row('Fees', order.feeTotal)}
          {((order.taxLines as Doc[]) || []).map((t) => (
            <div key={`${t.name}-${t.rate}`} className="flex justify-between py-1 text-sm">
              <span className="text-muted-foreground">
                {String(t.name)} ({Number(t.rate)}%){order.pricesIncludeTax ? ' included' : ''}
              </span>
              <span>{m(t.amount)}</span>
            </div>
          ))}
          {row('Gift card', order.giftCardTotal, true)}
          {row('Reward points', order.pointsTotal, true)}
          <div className="mt-2 flex justify-between border-t border-border pt-3 font-semibold">
            <span>Total</span>
            <span>{m(order.amount)}</span>
          </div>
          {row('Refunded', order.refundedTotal, true)}
          <div className="mt-6 flex flex-col gap-4">
            <AddressBlock title="Billing address" a={order.billingAddress as Doc} />
            <AddressBlock title="Delivery address" a={order.shippingAddress as Doc} />
          </div>
          {Boolean(order.customerNote) && (
            <p className="mt-4 whitespace-pre-line text-sm">
              <strong>Your note:</strong> {String(order.customerNote)}
            </p>
          )}
        </aside>
      </div>
      {isOwner && (
        <Link href="/account" className="up-link text-sm underline">
          Back to my account
        </Link>
      )}
    </div>
  )
}
