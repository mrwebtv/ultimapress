'use client'

import Link from 'next/link'
import React, { useState } from 'react'

import type { ProductCard as Card } from '@/store/catalogue'

import { formatMoney, storeApi, toggleInList, useList } from './client'
import { QuickView } from './QuickView'
import { Stars } from './Stars'

export function Price({ amount, regular, to, range, currency, suffix, className = '' }: { amount: number; regular?: number; to?: number; range?: boolean; currency: string; suffix?: string; className?: string }) {
  return (
    <span className={`inline-flex flex-wrap items-baseline gap-2 ${className}`}>
      {range && to && to > amount ? (
        <span className="font-semibold">
          {formatMoney(amount, currency)} – {formatMoney(to, currency)}
        </span>
      ) : (
        <>
          <span className="font-semibold">{formatMoney(amount, currency)}</span>
          {regular !== undefined && regular > amount && <s className="text-sm text-muted-foreground">{formatMoney(regular, currency)}</s>}
        </>
      )}
      {suffix && <span className="text-xs text-muted-foreground">{suffix}</span>}
    </span>
  )
}

export function StockBadge({ stock }: { stock: Card['stock'] }) {
  if (stock === 'in_stock') return null
  return (
    <span className="rounded-full border border-border bg-card px-2 py-0.5 text-xs text-muted-foreground">
      {stock === 'backorder' ? 'On backorder' : 'Out of stock'}
    </span>
  )
}

export const HeartIcon = ({ on }: { on: boolean }) => (
  <svg aria-hidden viewBox="0 0 24 24" width="18" height="18" fill={on ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2">
    <path d="M12 21s-7-4.5-9.5-9A5.5 5.5 0 0 1 12 6a5.5 5.5 0 0 1 9.5 6C19 16.5 12 21 12 21z" />
  </svg>
)

export const CompareIcon = () => (
  <svg aria-hidden viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2">
    <path d="M7 4v16M17 4v16M3 8h8M13 16h8" />
  </svg>
)

/** A product in a grid: photo, name, price, rating, and buttons for quick view, wishlist and compare. */
export function ProductCard({ product, options }: { product: Card; options: { wishlist: boolean; compare: boolean; suffix?: string } }) {
  const wish = useList('wishlist')
  const compare = useList('compare')
  const [quick, setQuick] = useState(false)
  const [adding, setAdding] = useState(false)
  const [note, setNote] = useState('')
  const id = Number(product.id)
  const href = `/product/${product.slug}`

  const add = async () => {
    setAdding(true)
    const res = await storeApi('cart/add', { product: product.id, quantity: 1 })
    setAdding(false)
    setNote(res.error || 'Added to basket')
    setTimeout(() => setNote(''), 2500)
  }

  const canQuickAdd = product.type === 'simple' || product.type === 'digital' || product.type === 'bundle'
  return (
    <article className="group relative flex flex-col overflow-hidden rounded-[var(--radius)] border border-border bg-card">
      <Link href={href} className="relative block aspect-square overflow-hidden bg-muted">
        {product.image ? (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={product.image.url} alt={product.image.alt || product.title} loading="lazy" className="h-full w-full object-cover transition-opacity duration-300" />
            {product.hoverImage && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={product.hoverImage.url} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover opacity-0 transition-opacity duration-300 group-hover:opacity-100" />
            )}
          </>
        ) : (
          <span className="flex h-full items-center justify-center text-sm text-muted-foreground">No photo yet</span>
        )}
        {product.onSale && <span className="absolute left-3 top-3 rounded-full px-2.5 py-1 text-xs font-semibold text-white" style={{ background: 'var(--up-accent)' }}>Sale</span>}
      </Link>
      <div className="absolute right-3 top-3 flex flex-col gap-2 opacity-100 transition-opacity md:opacity-0 md:group-hover:opacity-100 md:group-focus-within:opacity-100">
        {options.wishlist && (
          <button type="button" aria-pressed={wish.includes(id)} aria-label={wish.includes(id) ? 'Remove from wishlist' : 'Add to wishlist'} onClick={() => toggleInList('wishlist', id)} className="flex h-9 w-9 items-center justify-center rounded-full border border-border bg-card shadow-sm" style={wish.includes(id) ? { color: 'var(--up-accent)' } : undefined}>
            <HeartIcon on={wish.includes(id)} />
          </button>
        )}
        {options.compare && (
          <button type="button" aria-pressed={compare.includes(id)} aria-label={compare.includes(id) ? 'Remove from compare' : 'Compare'} onClick={() => toggleInList('compare', id)} className="flex h-9 w-9 items-center justify-center rounded-full border border-border bg-card shadow-sm" style={compare.includes(id) ? { color: 'var(--up-primary)' } : undefined}>
            <CompareIcon />
          </button>
        )}
        <button type="button" aria-label="Quick view" onClick={() => setQuick(true)} className="flex h-9 w-9 items-center justify-center rounded-full border border-border bg-card shadow-sm">
          <svg aria-hidden viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z" />
            <circle cx="12" cy="12" r="3" />
          </svg>
        </button>
      </div>
      <div className="flex flex-1 flex-col gap-2 p-4">
        <h3 className="up-heading text-base font-semibold leading-snug">
          <Link href={href} className="hover:underline">
            {product.title}
          </Link>
        </h3>
        {product.ratingCount > 0 && <Stars value={product.rating} count={product.ratingCount} small />}
        <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-1">
          <Price amount={product.price} regular={product.regular} to={product.priceTo} range={product.priceRange} currency={product.currency} suffix={options.suffix} />
          <StockBadge stock={product.stock} />
        </div>
        {product.type === 'external' && product.externalUrl ? (
          <a href={product.externalUrl} target="_blank" rel="noopener noreferrer nofollow sponsored" className="up-btn mt-2 !py-2 text-sm">
            {product.externalButtonText || 'Buy now'}
          </a>
        ) : canQuickAdd && !product.needsOptions && product.stock !== 'out_of_stock' ? (
          <button type="button" disabled={adding} onClick={add} className="up-btn mt-2 !py-2 text-sm">
            {adding ? 'Adding…' : 'Add to basket'}
          </button>
        ) : (
          <Link href={href} className="up-btn up-btn-outline mt-2 !py-2 text-sm">
            {product.stock === 'out_of_stock' ? 'View' : 'Choose options'}
          </Link>
        )}
        {note && (
          <p role="status" className="text-sm text-muted-foreground">
            {note} {note === 'Added to basket' && <Link href="/cart" className="up-link underline">View basket</Link>}
          </p>
        )}
      </div>
      {quick && <QuickView slug={product.slug} onClose={() => setQuick(false)} />}
    </article>
  )
}
