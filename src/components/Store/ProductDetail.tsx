'use client'

import Link from 'next/link'
import React, { useEffect, useMemo, useState } from 'react'

import type { ProductView } from '@/store/catalogue'

import { formatMoney, storeApi, toggleInList, useList, writeList, readList } from './client'
import { CompareIcon, HeartIcon, Price } from './ProductCard'
import { Stars } from './Stars'

type Settings = { wishlist: boolean; compare: boolean }

const STOCK_TEXT = { in_stock: 'In stock', out_of_stock: 'Out of stock', backorder: 'Available on backorder' } as const

/**
 * The product's photos and buy box. Choosing options picks the matching variation, and
 * its price, stock and photos replace the product's.
 */
export function ProductDetail({ product, settings, compact = false }: { product: ProductView; settings: Settings; compact?: boolean }) {
  const [chosen, setChosen] = useState<Record<string, string>>({})
  const [qty, setQty] = useState(product.minQty || 1)
  const [extras, setExtras] = useState<Record<string, string>>({})
  const [groupQty, setGroupQty] = useState<Record<string, number>>({})
  const [photo, setPhoto] = useState(0)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<{ text: string; ok?: boolean } | null>(null)
  const [uploading, setUploading] = useState<string | null>(null)
  // Subscriptions: '' = one-off purchase, or a schedule ("1:month").
  const sub = product.subscription
  const [plan, setPlan] = useState(sub?.only ? sub.plans[0]?.key || '' : '')
  const [lastPlan, setLastPlan] = useState(sub?.plans[0]?.key || '')
  const wish = useList('wishlist')
  const compare = useList('compare')
  const id = Number(product.id)

  // Recently viewed (kept in the browser).
  useEffect(() => {
    if (compact) return
    const list = readList('recent').filter((x) => x !== id)
    writeList('recent', [id, ...list])
  }, [id, compact])

  const variable = product.type === 'variable'
  const variant = useMemo(() => {
    if (!variable) return null
    if (product.attributes.some((a) => !chosen[a.id])) return null
    return product.variants.find((v) => product.attributes.every((a) => v.options.includes(chosen[a.id]))) || null
  }, [variable, chosen, product])

  // A value can be picked when some variation with it (and the other choices) can be bought.
  const possible = (attrId: string, optionId: string) =>
    product.variants.some(
      (v) =>
        v.options.includes(optionId) &&
        v.stock !== 'out_of_stock' &&
        product.attributes.every((a) => a.id === attrId || !chosen[a.id] || v.options.includes(chosen[a.id])),
    )

  // With one variation only, pick it straight away.
  useEffect(() => {
    if (variable && product.variants.length === 1) {
      const v = product.variants[0]
      const pick: Record<string, string> = {}
      for (const a of product.attributes) {
        const o = a.options.find((x) => v.options.includes(x.id))
        if (o) pick[a.id] = o.id
      }
      setChosen(pick)
    }
  }, [variable, product])

  const images = variant?.images?.length ? [...variant.images, ...product.images] : product.images
  useEffect(() => setPhoto(0), [variant?.id])

  const extraPrice = product.customOptions.reduce((t, o) => {
    const v = extras[o.id]
    if (!v || (o.type === 'checkbox' && v !== 'yes')) return t
    if (o.type === 'select') return t + (o.choices.find((c) => c.label === v)?.extraPrice || 0)
    return t + o.extraPrice
  }, 0)

  const tier = [...product.tierPrices].filter((t) => qty >= t.minQty).sort((a, b) => b.minQty - a.minQty)[0]
  const base = variant ? variant.price : product.price
  const tiered = tier ? (tier.type === 'percent' ? Math.round(base * (1 - tier.value / 100)) : Math.min(base, tier.value)) : base
  const unit = tiered + extraPrice
  const regular = (variant ? variant.regular : product.regular) + extraPrice
  const stock = variant ? variant.stock : variable ? null : product.stock
  const inventory = variant ? variant.inventory : product.inventory
  const sku = variant?.sku || product.sku

  const upload = async (optionId: string, file: File) => {
    setUploading(optionId)
    const form = new FormData()
    form.append('file', file)
    // Payload reads the other form fields only from `_payload` (JSON), next to the file.
    form.append('_payload', JSON.stringify({ kind: 'option' }))
    const r = await fetch('/api/store/upload', { method: 'POST', body: form, credentials: 'include' })
    const b = await r.json().catch(() => ({}))
    setUploading(null)
    if (!r.ok) return setMessage({ text: b.error || 'The upload failed.' })
    setExtras((e) => ({ ...e, [optionId]: b.value, [`${optionId}:name`]: b.name }))
  }

  const add = async () => {
    setMessage(null)
    if (product.type === 'grouped') {
      const picks = Object.entries(groupQty).filter(([, n]) => n > 0)
      if (!picks.length) return setMessage({ text: 'Choose how many of each you would like.' })
      setBusy(true)
      for (const [pid, n] of picks) {
        const r = await storeApi('cart/add', { product: Number(pid), quantity: n })
        if (r.error) {
          setBusy(false)
          return setMessage({ text: r.error })
        }
      }
      setBusy(false)
      return setMessage({ text: 'Added to your basket.', ok: true })
    }
    if (variable && !variant) return setMessage({ text: `Please choose ${product.attributes.filter((a) => !chosen[a.id]).map((a) => a.label.toLowerCase()).join(' and ')}.` })
    const options = product.customOptions.filter((o) => extras[o.id]).map((o) => ({ id: o.id, value: extras[o.id] }))
    setBusy(true)
    const r = await storeApi('cart/add', { product: product.id, variant: variant?.id, quantity: qty, options, plan: plan || undefined })
    setBusy(false)
    setMessage(r.error ? { text: r.error } : { text: 'Added to your basket.', ok: true })
  }

  const field = 'w-full rounded-[var(--radius)] border border-border bg-background px-3 py-2'
  return (
    <div className={`grid gap-8 ${compact ? 'md:grid-cols-2' : 'lg:grid-cols-2 lg:gap-14'}`}>
      {/* Photos */}
      <div>
        <div className="relative aspect-square overflow-hidden rounded-[var(--radius)] border border-border bg-muted">
          {images[photo] ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={images[photo].url} alt={images[photo].alt || product.title} className="h-full w-full object-cover" />
          ) : (
            <span className="flex h-full items-center justify-center text-muted-foreground">No photo yet</span>
          )}
          {(variant ? variant.onSale : product.onSale) && <span className="absolute left-4 top-4 rounded-full px-3 py-1 text-sm font-semibold text-white" style={{ background: 'var(--up-accent)' }}>Sale</span>}
        </div>
        {images.length > 1 && (
          <div className="mt-3 grid grid-cols-5 gap-2">
            {images.slice(0, compact ? 5 : 10).map((im, i) => (
              <button key={`${im.url}-${i}`} type="button" onClick={() => setPhoto(i)} aria-label={`Photo ${i + 1}`} className={`aspect-square overflow-hidden rounded-[var(--radius)] border ${i === photo ? 'border-[color:var(--up-primary)] ring-2 ring-[color:var(--up-primary)]' : 'border-border'}`}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={im.url} alt="" className="h-full w-full object-cover" loading="lazy" />
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Buy box */}
      <div className="flex flex-col gap-5">
        <div>
          {product.brand && (
            <Link href={`/shop/brand/${product.brand.slug}`} className="text-sm uppercase tracking-wide text-muted-foreground hover:underline">
              {product.brand.title}
            </Link>
          )}
          {compact ? <h2 className="up-heading text-2xl font-semibold">{product.title}</h2> : <h1 className="up-heading text-3xl font-semibold md:text-4xl">{product.title}</h1>}
          {product.ratingCount > 0 && (
            <a href="#reviews" className="mt-2 inline-block">
              <Stars value={product.rating} count={product.ratingCount} />
            </a>
          )}
        </div>

        {product.type !== 'grouped' && (
          <Price
            className="text-2xl"
            amount={variable && !variant ? product.price : unit}
            to={variable && !variant ? product.priceTo : undefined}
            range={variable && !variant && product.priceRange}
            regular={variable && !variant ? undefined : regular}
            currency={product.currency}
            suffix={product.priceSuffix}
          />
        )}

        {product.shortDescription && <p className="whitespace-pre-line text-muted-foreground">{product.shortDescription}</p>}

        {sub && product.type !== 'grouped' && (
          <SubscribeChoice
            sub={sub}
            plan={plan}
            unit={unit}
            currency={product.currency}
            onChange={(p) => {
              setPlan(p)
              if (p) setLastPlan(p)
            }}
            lastPlan={lastPlan}
          />
        )}

        {/* Attributes */}
        {product.attributes.map((a) => (
          <fieldset key={a.id}>
            <legend className="mb-2 text-sm font-semibold">
              {a.label}
              {chosen[a.id] && <span className="font-normal text-muted-foreground">: {a.options.find((o) => o.id === chosen[a.id])?.label}</span>}
            </legend>
            {a.display === 'dropdown' ? (
              <select className={field} value={chosen[a.id] || ''} onChange={(e) => setChosen({ ...chosen, [a.id]: e.target.value })}>
                <option value="">Choose {a.label.toLowerCase()}</option>
                {a.options.map((o) => (
                  <option key={o.id} value={o.id} disabled={!possible(a.id, o.id)}>
                    {o.label}
                    {!possible(a.id, o.id) ? ' (unavailable)' : ''}
                  </option>
                ))}
              </select>
            ) : (
              <div className="flex flex-wrap gap-2">
                {a.options.map((o) => {
                  const on = chosen[a.id] === o.id
                  const ok = possible(a.id, o.id)
                  const swatch = a.display === 'swatches' && o.swatch
                  return (
                    <button
                      key={o.id}
                      type="button"
                      aria-pressed={on}
                      title={o.label}
                      onClick={() => setChosen({ ...chosen, [a.id]: on ? '' : o.id })}
                      className={`relative rounded-[var(--radius)] border text-sm transition ${swatch ? 'h-10 w-10 !rounded-full' : 'px-4 py-2'} ${on ? 'border-[color:var(--up-primary)] ring-2 ring-[color:var(--up-primary)]' : 'border-border'} ${ok ? '' : 'opacity-40 line-through'}`}
                      style={swatch ? { background: o.swatch || undefined } : undefined}
                    >
                      {swatch ? <span className="sr-only">{o.label}</span> : o.label}
                    </button>
                  )
                })}
              </div>
            )}
          </fieldset>
        ))}

        {/* Grouped products */}
        {product.type === 'grouped' && (
          <div className="divide-y divide-border rounded-[var(--radius)] border border-border">
            {product.grouped.map((g) => (
              <div key={String(g.id)} className="flex items-center gap-3 p-3">
                <input type="number" min={0} max={999} aria-label={`Quantity of ${g.title}`} value={groupQty[String(g.id)] || 0} disabled={g.stock === 'out_of_stock' || g.needsOptions} onChange={(e) => setGroupQty({ ...groupQty, [String(g.id)]: Math.max(0, Number(e.target.value) || 0) })} className="w-16 rounded-[var(--radius)] border border-border bg-background px-2 py-1" />
                <Link href={`/product/${g.slug}`} className="flex-1 hover:underline">
                  {g.title}
                </Link>
                <Price amount={g.price} regular={g.regular} currency={g.currency} />
              </div>
            ))}
          </div>
        )}

        {/* Bundle contents */}
        {product.bundle.length > 0 && (
          <div className="rounded-[var(--radius)] border border-border p-4">
            <p className="mb-2 text-sm font-semibold">In this bundle</p>
            <ul className="list-inside list-disc text-sm text-muted-foreground">
              {product.bundle.map((b) => (
                <li key={b.slug}>
                  {b.quantity} × {b.slug ? <Link href={`/product/${b.slug}`} className="hover:underline">{b.title}</Link> : b.title}
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Extra options */}
        {product.customOptions.map((o) => (
          <div key={o.id}>
            {o.type !== 'checkbox' && (
              <label htmlFor={`opt-${o.id}`} className="mb-1.5 block text-sm font-semibold">
                {o.label}
                {o.required && <span aria-hidden> *</span>}
                {o.extraPrice > 0 && o.type !== 'select' && <span className="font-normal text-muted-foreground"> (+{formatMoney(o.extraPrice, product.currency)})</span>}
              </label>
            )}
            {o.type === 'text' && <input id={`opt-${o.id}`} className={field} maxLength={o.maxLength || 500} value={extras[o.id] || ''} onChange={(e) => setExtras({ ...extras, [o.id]: e.target.value })} />}
            {o.type === 'textarea' && <textarea id={`opt-${o.id}`} className={field} rows={3} maxLength={o.maxLength || 500} value={extras[o.id] || ''} onChange={(e) => setExtras({ ...extras, [o.id]: e.target.value })} />}
            {o.type === 'date' && <input id={`opt-${o.id}`} type="date" className={field} value={extras[o.id] || ''} onChange={(e) => setExtras({ ...extras, [o.id]: e.target.value })} />}
            {o.type === 'select' && (
              <select id={`opt-${o.id}`} className={field} value={extras[o.id] || ''} onChange={(e) => setExtras({ ...extras, [o.id]: e.target.value })}>
                <option value="">Choose…</option>
                {o.choices.map((c) => (
                  <option key={c.label} value={c.label}>
                    {c.label}
                    {c.extraPrice > 0 ? ` (+${formatMoney(c.extraPrice, product.currency)})` : ''}
                  </option>
                ))}
              </select>
            )}
            {o.type === 'checkbox' && (
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={extras[o.id] === 'yes'} onChange={(e) => setExtras({ ...extras, [o.id]: e.target.checked ? 'yes' : '' })} />
                {o.label}
                {o.extraPrice > 0 && <span className="text-muted-foreground">(+{formatMoney(o.extraPrice, product.currency)})</span>}
              </label>
            )}
            {o.type === 'file' && (
              <div className="flex flex-wrap items-center gap-3 text-sm">
                <input id={`opt-${o.id}`} type="file" accept="image/jpeg,image/png,image/webp,image/gif,application/pdf" onChange={(e) => e.target.files?.[0] && upload(o.id, e.target.files[0])} />
                {uploading === o.id && <span>Uploading…</span>}
                {extras[`${o.id}:name`] && <span className="text-muted-foreground">✓ {extras[`${o.id}:name`]}</span>}
              </div>
            )}
          </div>
        ))}

        {product.tierPrices.length > 0 && (
          <div className="text-sm text-muted-foreground">
            <p className="font-semibold text-foreground">Buy more, pay less</p>
            <ul>
              {product.tierPrices.map((t) => (
                <li key={t.minQty}>
                  {t.minQty}+ : {t.type === 'percent' ? `${t.value}% off` : `${formatMoney(t.value, product.currency)} each`}
                </li>
              ))}
            </ul>
          </div>
        )}

        {stock && (
          <p className="text-sm" style={{ color: stock === 'out_of_stock' ? 'var(--destructive, #b91c1c)' : undefined }}>
            {STOCK_TEXT[stock]}
            {stock === 'in_stock' && product.showStockCount && inventory !== null && inventory !== undefined ? ` (${inventory} left)` : ''}
          </p>
        )}

        {/* Add to basket */}
        {product.type === 'external' ? (
          product.externalUrl && (
            <a href={product.externalUrl} target="_blank" rel="noopener noreferrer nofollow sponsored" className="up-btn self-start">
              {product.externalButtonText || 'Buy now'}
            </a>
          )
        ) : (
          <div className="flex flex-wrap items-center gap-3">
            {product.type !== 'grouped' && (
              <div className="flex items-center rounded-[var(--radius)] border border-border">
                <button type="button" aria-label="One less" className="px-3 py-2" onClick={() => setQty(Math.max(product.minQty || 1, qty - 1))}>
                  −
                </button>
                <input aria-label="Quantity" type="number" min={product.minQty || 1} max={product.maxQty || 9999} value={qty} onChange={(e) => setQty(Math.max(1, Math.min(product.maxQty || 9999, Number(e.target.value) || 1)))} className="w-14 bg-transparent text-center" />
                <button type="button" aria-label="One more" className="px-3 py-2" onClick={() => setQty(Math.min(product.maxQty || 9999, qty + 1))}>
                  +
                </button>
              </div>
            )}
            <button type="button" className="up-btn flex-1 sm:flex-none" disabled={busy || stock === 'out_of_stock'} onClick={add}>
              {busy ? 'Adding…' : stock === 'out_of_stock' ? 'Out of stock' : stock === 'backorder' ? 'Pre-order' : 'Add to basket'}
            </button>
            {settings.wishlist && (
              <button type="button" aria-pressed={wish.includes(id)} aria-label={wish.includes(id) ? 'Remove from wishlist' : 'Add to wishlist'} onClick={() => toggleInList('wishlist', id)} className="flex h-11 w-11 items-center justify-center rounded-full border border-border" style={wish.includes(id) ? { color: 'var(--up-accent)' } : undefined}>
                <HeartIcon on={wish.includes(id)} />
              </button>
            )}
            {settings.compare && (
              <button type="button" aria-pressed={compare.includes(id)} aria-label={compare.includes(id) ? 'Remove from compare' : 'Compare'} onClick={() => toggleInList('compare', id)} className="flex h-11 w-11 items-center justify-center rounded-full border border-border" style={compare.includes(id) ? { color: 'var(--up-primary)' } : undefined}>
                <CompareIcon />
              </button>
            )}
          </div>
        )}
        {product.minQty > 1 && <p className="text-sm text-muted-foreground">Minimum order: {product.minQty}</p>}
        {message && (
          <p role="status" className="text-sm" style={{ color: message.ok ? undefined : 'var(--destructive, #b91c1c)' }}>
            {message.text}{' '}
            {message.ok && (
              <Link href="/cart" className="up-link font-semibold underline">
                View basket
              </Link>
            )}
          </p>
        )}

        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 border-t border-border pt-4 text-sm text-muted-foreground">
          {sku && (
            <>
              <dt>SKU</dt>
              <dd>{sku}</dd>
            </>
          )}
          {product.categories.length > 0 && (
            <>
              <dt>Category</dt>
              <dd>
                {product.categories.map((c, i) => (
                  <React.Fragment key={c.slug}>
                    {i > 0 && ', '}
                    <Link href={`/shop/category/${c.slug}`} className="hover:underline">
                      {c.title}
                    </Link>
                  </React.Fragment>
                ))}
              </dd>
            </>
          )}
          {product.tags.length > 0 && (
            <>
              <dt>Tags</dt>
              <dd>
                {product.tags.map((t, i) => (
                  <React.Fragment key={t.slug}>
                    {i > 0 && ', '}
                    <Link href={`/shop/tag/${t.slug}`} className="hover:underline">
                      {t.title}
                    </Link>
                  </React.Fragment>
                ))}
              </dd>
            </>
          )}
        </dl>
        {compact && (
          <Link href={`/product/${product.slug}`} className="up-link text-sm font-semibold underline">
            Full details
          </Link>
        )}
      </div>
    </div>
  )
}

type SubOffer = NonNullable<ProductView['subscription']>

/** One-off or Subscribe & Save, how often, and what a subscription costs. */
function SubscribeChoice({
  sub,
  plan,
  lastPlan,
  unit,
  currency,
  onChange,
}: {
  sub: SubOffer
  plan: string
  lastPlan: string
  unit: number
  currency: string
  onChange: (plan: string) => void
}) {
  const subscribed = Math.round((unit * (100 - sub.discountPercent)) / 100)
  const label = (k: string) => sub.plans.find((p) => p.key === k)?.label || ''
  const schedule = (
    <select
      aria-label="How often"
      className="rounded-[var(--radius)] border border-border bg-background px-2 py-1.5 text-sm"
      value={plan || lastPlan}
      onChange={(e) => onChange(e.target.value)}
    >
      {sub.plans.map((p) => (
        <option key={p.key} value={p.key}>
          {p.label.replace(/^./, (c) => c.toUpperCase())}
        </option>
      ))}
    </select>
  )
  const terms = [
    sub.trialDays > 0 ? `${sub.trialDays}-day free trial` : '',
    sub.signUpFee > 0 ? `${formatMoney(sub.signUpFee, currency)} sign-up fee` : '',
    sub.length > 0 ? `ends after ${sub.length} payment${sub.length === 1 ? '' : 's'}` : 'cancel any time',
  ].filter(Boolean)

  if (sub.only) {
    return (
      <div className="flex flex-col gap-2 rounded-[var(--radius)] border border-border p-4 text-sm">
        <div className="flex flex-wrap items-center gap-2">
          <strong>
            {formatMoney(subscribed, currency)} {label(plan || lastPlan)}
          </strong>
          {sub.plans.length > 1 && schedule}
        </div>
        <p className="text-muted-foreground">Subscription: {terms.join(', ')}.</p>
      </div>
    )
  }
  const option = 'flex cursor-pointer items-start gap-3 rounded-[var(--radius)] border p-3'
  return (
    <fieldset className="flex flex-col gap-2 text-sm">
      <legend className="sr-only">How would you like to buy?</legend>
      <label className={`${option} ${!plan ? 'border-[color:var(--up-primary)]' : 'border-border'}`}>
        <input type="radio" name="purchase" checked={!plan} onChange={() => onChange('')} className="mt-1" />
        <span>
          <strong>One-off purchase</strong> · {formatMoney(unit, currency)}
        </span>
      </label>
      <label className={`${option} ${plan ? 'border-[color:var(--up-primary)]' : 'border-border'}`}>
        <input type="radio" name="purchase" checked={Boolean(plan)} onChange={() => onChange(lastPlan)} className="mt-1" />
        <span className="flex flex-col gap-2">
          <span>
            <strong>Subscribe{sub.discountPercent > 0 ? ` & save ${sub.discountPercent}%` : ''}</strong> · {formatMoney(subscribed, currency)}
          </span>
          {plan && (
            <span className="flex flex-wrap items-center gap-2">
              {sub.plans.length > 1 ? schedule : <span>{label(plan).replace(/^./, (c) => c.toUpperCase())}</span>}
              <span className="text-muted-foreground">Skip or cancel any time.</span>
            </span>
          )}
        </span>
      </label>
    </fieldset>
  )
}

