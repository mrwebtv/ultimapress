'use client'

import Link from 'next/link'
import React, { useEffect, useState } from 'react'

import type { ProductCard as Card } from '@/store/catalogue'

import { formatMoney, setCurrency, storeApi, useCart, type CartState } from './client'
import { ProductCard } from './ProductCard'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Line = any

/** Totals box, shared by the basket and the checkout. */
export function Totals({ state }: { state: CartState }) {
  const q = state.quote
  if (!q) return null
  const c = q.currency.code
  const t = q.totals
  const row = (label: React.ReactNode, value: number, minus = false) => (
    <div className="flex justify-between gap-4 py-1">
      <span className="text-muted-foreground">{label}</span>
      <span>
        {minus && value > 0 ? '−' : ''}
        {formatMoney(value, c)}
      </span>
    </div>
  )
  return (
    <div className="text-sm">
      {row('Subtotal', t.subtotal)}
      {t.discount > 0 && row(`Discount${q.coupons.length ? ` (${q.coupons.map((x: { code: string }) => x.code).join(', ')})` : ''}`, t.discount, true)}
      {q.shippingRequired && (q.shipping ? row(`Delivery: ${q.shipping.title}`, t.shipping) : <div className="flex justify-between py-1"><span className="text-muted-foreground">Delivery</span><span>Chosen at checkout</span></div>)}
      {t.fees > 0 && row('Payment fee', t.fees)}
      {(t.taxLines || []).map((l: { name: string; rate: number; amount: number }) => (
        <React.Fragment key={`${l.name}-${l.rate}`}>{row(`${l.name} (${l.rate}%)${q.pricesIncludeTax ? ' included' : ''}`, l.amount)}</React.Fragment>
      ))}
      {t.giftCard > 0 && row('Gift card', t.giftCard, true)}
      {t.points > 0 && row(`Reward points (${q.pointsUsed})`, t.points, true)}
      <div className="mt-2 flex justify-between gap-4 border-t border-border pt-3 text-base font-semibold">
        <span>Total</span>
        <span>{formatMoney(t.total, c)}</span>
      </div>
      {q.pointsEarned > 0 && <p className="mt-2 text-muted-foreground">You will earn {q.pointsEarned} reward points.</p>}
    </div>
  )
}

/** Coupon and gift card codes. */
export function Codes({ state }: { state: CartState }) {
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const checkout = (state.cart?.checkout || {}) as { couponCodes?: string[]; giftCardCodes?: string[] }
  const coupons = checkout.couponCodes || []
  const cards = checkout.giftCardCodes || []
  const messages = [...(state.quote?.couponMessages || []), ...(state.quote?.giftCardMessages || [])].filter((m: { error: string | null }) => m.error)

  const apply = async () => {
    const c = code.trim().toUpperCase()
    if (!c) return
    setBusy(true)
    setError('')
    // A gift card code is tried when it is not a coupon.
    let r = await storeApi('cart/update', { couponCodes: [...coupons, c] })
    const bad = r.quote?.couponMessages?.find((m: { code: string; error: string | null }) => m.code === c && m.error)
    if (bad) {
      await storeApi('cart/update', { couponCodes: coupons })
      r = await storeApi('cart/update', { giftCardCodes: [...cards, c] })
      const badCard = r.quote?.giftCardMessages?.find((m: { code: string; error: string | null }) => m.code === c && m.error)
      if (badCard) {
        await storeApi('cart/update', { giftCardCodes: cards })
        setError(bad.error)
      }
    }
    if (r.error) setError(r.error)
    setBusy(false)
    setCode('')
  }
  const remove = (kind: 'couponCodes' | 'giftCardCodes', c: string) => storeApi('cart/update', { [kind]: (kind === 'couponCodes' ? coupons : cards).filter((x) => x !== c) })

  return (
    <div>
      <div className="flex gap-2">
        <input value={code} onChange={(e) => setCode(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), apply())} placeholder="Coupon or gift card code" aria-label="Coupon or gift card code" className="min-w-0 flex-1 rounded-[var(--radius)] border border-border bg-background px-3 py-2 text-sm" />
        <button type="button" onClick={apply} disabled={busy || !code.trim()} className="up-btn up-btn-outline !px-4 !py-2 text-sm">
          Apply
        </button>
      </div>
      {error && <p className="mt-2 text-sm" style={{ color: 'var(--destructive, #b91c1c)' }}>{error}</p>}
      {messages.map((m: { code: string; error: string }) => (
        <p key={m.code} className="mt-2 text-sm" style={{ color: 'var(--destructive, #b91c1c)' }}>
          {m.code}: {m.error}
        </p>
      ))}
      <div className="mt-2 flex flex-wrap gap-2">
        {coupons.map((c) => (
          <button key={c} type="button" onClick={() => remove('couponCodes', c)} className="rounded-full border border-border px-3 py-1 text-xs" aria-label={`Remove coupon ${c}`}>
            {c} ✕
          </button>
        ))}
        {cards.map((c) => (
          <button key={c} type="button" onClick={() => remove('giftCardCodes', c)} className="rounded-full border border-border px-3 py-1 text-xs" aria-label={`Remove gift card ${c}`}>
            Gift card {c.slice(-4)} ✕
          </button>
        ))}
      </div>
    </div>
  )
}

export function CurrencyPicker({ state }: { state: CartState }) {
  const list = (state.settings?.currencies || []) as { code: string; label: string }[]
  if (list.length < 2) return null
  return (
    <label className="flex items-center gap-2 text-sm">
      Currency
      <select value={state.quote?.currency?.code} onChange={(e) => setCurrency(e.target.value)} className="rounded-[var(--radius)] border border-border bg-background px-2 py-1">
        {list.map((c) => (
          <option key={c.code} value={c.code}>
            {c.code}
          </option>
        ))}
      </select>
    </label>
  )
}

export function LineItem({ line, currency, editable = true }: { line: Line; currency: string; editable?: boolean }) {
  const [busy, setBusy] = useState(false)
  const set = async (quantity: number) => {
    setBusy(true)
    await storeApi('cart/item', { itemId: line.id, quantity })
    setBusy(false)
  }
  return (
    <li className={`flex gap-4 py-5 ${busy ? 'opacity-60' : ''}`}>
      <Link href={`/product/${line.slug}`} className="h-20 w-20 shrink-0 overflow-hidden rounded-[var(--radius)] border border-border bg-muted md:h-24 md:w-24">
        {line.image && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={line.image} alt="" className="h-full w-full object-cover" />
        )}
      </Link>
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div className="flex justify-between gap-4">
          <Link href={`/product/${line.slug}`} className="font-semibold hover:underline">
            {line.title}
          </Link>
          <span className="font-semibold">{formatMoney(line.total, currency)}</span>
        </div>
        {line.variantTitle && <span className="text-sm text-muted-foreground">{line.variantTitle}</span>}
        {(line.options || []).map((o: { id: string; label: string; value: string }) => (
          <span key={o.id} className="text-sm text-muted-foreground">
            {o.label}: {/^\d+:[a-f0-9]{48}$/.test(o.value) ? 'file attached' : o.value}
          </span>
        ))}
        <span className="text-sm text-muted-foreground">
          {formatMoney(line.unitPrice, currency)} each
          {line.onSale && line.regularPrice > line.unitPrice && <s className="ml-2">{formatMoney(line.regularPrice, currency)}</s>}
          {line.backorder && ' · on backorder'}
        </span>
        {line.plan && !(editable && line.subscribeOptions && !line.subscribeOptions.only) && (
          <span className="text-sm">
            Subscription, {line.planLabel}
            {line.trialDays > 0 ? ` · ${line.trialDays}-day free trial` : ''}
            {line.renewalUnitPrice !== null && line.renewalUnitPrice !== line.unitPrice ? ` · then ${formatMoney(line.renewalUnitPrice, currency)} each` : ''}
          </span>
        )}
        {editable && line.subscribeOptions && !line.subscribeOptions.only && (
          <label className="flex items-center gap-2 text-sm">
            <select
              aria-label="One-off or subscription"
              className="rounded-[var(--radius)] border border-border bg-background px-2 py-1"
              value={line.plan || ''}
              disabled={busy}
              onChange={(e) => storeApi('cart/item', { itemId: line.id, plan: e.target.value })}
            >
              <option value="">One-off purchase</option>
              {line.subscribeOptions.plans.map((p: { key: string; label: string }) => (
                <option key={p.key} value={p.key}>
                  Subscribe{line.subscribeOptions.discountPercent ? ` & save ${line.subscribeOptions.discountPercent}%` : ''}, {p.label}
                </option>
              ))}
            </select>
          </label>
        )}
        {line.error && <span className="text-sm" style={{ color: 'var(--destructive, #b91c1c)' }}>{line.error}</span>}
        {editable ? (
          <div className="mt-1 flex items-center gap-3">
            <div className="flex items-center rounded-[var(--radius)] border border-border text-sm">
              <button type="button" aria-label="One less" className="px-3 py-1" onClick={() => set(line.quantity - 1)} disabled={busy}>
                −
              </button>
              <span className="w-8 text-center" aria-label="Quantity">{line.quantity}</span>
              <button type="button" aria-label="One more" className="px-3 py-1" onClick={() => set(line.quantity + 1)} disabled={busy}>
                +
              </button>
            </div>
            <button type="button" className="text-sm text-muted-foreground underline" onClick={() => set(0)} disabled={busy}>
              Remove
            </button>
          </div>
        ) : (
          <span className="text-sm">Quantity: {line.quantity}</span>
        )}
      </div>
    </li>
  )
}

/** The basket page. */
export function CartPage({ options }: { options: { wishlist: boolean; compare: boolean } }) {
  const state = useCart()
  const [cross, setCross] = useState<Card[]>([])
  const ids = (state?.quote?.lines || []).map((l: Line) => l.productId).join(',')
  useEffect(() => {
    if (!ids) return setCross([])
    fetch(`/api/store/cross-sells?ids=${ids}`, { credentials: 'include' })
      .then((r) => (r.ok ? r.json() : { products: [] }))
      .then((b) => setCross(b.products || []))
      .catch(() => setCross([]))
  }, [ids])

  if (!state) return <p className="text-muted-foreground">Loading your basket…</p>
  const q = state.quote
  if (!q?.lines?.length)
    return (
      <div className="rounded-[var(--radius)] border border-dashed border-border p-10 text-center">
        <p className="mb-4 text-muted-foreground">Your basket is empty.</p>
        <Link href="/shop" className="up-btn">
          Go to the shop
        </Link>
      </div>
    )
  const under = q.minimumOrder > 0 && q.totals.subtotal < q.minimumOrder
  return (
    <>
      <div className="grid gap-10 lg:grid-cols-[1fr_380px]">
        <div>
          {q.errors.map((e: string) => (
            <p key={e} className="mb-3 rounded-[var(--radius)] border border-border bg-card p-3 text-sm">
              {e}
            </p>
          ))}
          <ul className="divide-y divide-border border-y border-border">
            {q.lines.map((l: Line) => (
              <LineItem key={l.id} line={l} currency={q.currency.code} />
            ))}
          </ul>
          <Link href="/shop" className="up-link mt-4 inline-block text-sm underline">
            Continue shopping
          </Link>
        </div>
        <aside className="flex h-fit flex-col gap-5 rounded-[var(--radius)] border border-border bg-card p-6 lg:sticky lg:top-6">
          <div className="flex items-center justify-between">
            <h2 className="up-heading text-xl font-semibold">Summary</h2>
            <CurrencyPicker state={state} />
          </div>
          <Codes state={state} />
          <Totals state={state} />
          {under && <p className="text-sm" style={{ color: 'var(--destructive, #b91c1c)' }}>The minimum order is {formatMoney(q.minimumOrder, q.currency.code)}. Please add a little more.</p>}
          {under ? (
            <span className="up-btn opacity-50" aria-disabled>
              Checkout
            </span>
          ) : (
            <Link href="/checkout" className="up-btn">
              Checkout
            </Link>
          )}
        </aside>
      </div>
      {cross.length > 0 && (
        <section className="mt-16">
          <h2 className="up-heading mb-6 text-2xl font-semibold">You might also need</h2>
          <div className="grid grid-cols-2 gap-4 md:gap-6 lg:grid-cols-4">
            {cross.map((c) => (
              <ProductCard key={String(c.id)} product={c} options={options} />
            ))}
          </div>
        </section>
      )}
    </>
  )
}
