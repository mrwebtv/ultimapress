'use client'

import Link from 'next/link'
import React, { useEffect, useState } from 'react'

import type { ProductCard as Card, ProductView } from '@/store/catalogue'

import { formatMoney, toggleInList, useList, type ListName } from './client'
import { ProductCard } from './ProductCard'
import { Stars } from './Stars'

function useProducts<T>(ids: number[], full = false) {
  const [items, setItems] = useState<T[] | null>(null)
  const key = ids.join(',')
  useEffect(() => {
    if (!key) return setItems([])
    let off = false
    fetch(`/api/store/products?ids=${key}${full ? '&full=1' : ''}`, { credentials: 'include' })
      .then((r) => (r.ok ? r.json() : { products: [] }))
      .then((b) => !off && setItems(b.products || []))
      .catch(() => !off && setItems([]))
    return () => {
      off = true
    }
  }, [key, full])
  return items
}

type Options = { wishlist: boolean; compare: boolean; suffix?: string }

/** "Recently viewed" under a product (kept in the visitor's browser only). */
export function RecentlyViewed({ exclude, options }: { exclude?: number; options: Options }) {
  const ids = useList('recent').filter((x) => x !== exclude).slice(0, 4)
  const items = useProducts<Card>(ids)
  if (!items?.length) return null
  return (
    <section className="mt-16">
      <h2 className="up-heading mb-6 text-2xl font-semibold">Recently viewed</h2>
      <div className="grid grid-cols-2 gap-4 md:gap-6 lg:grid-cols-4">
        {items.map((c) => (
          <ProductCard key={String(c.id)} product={c} options={options} />
        ))}
      </div>
    </section>
  )
}

/** The wishlist page: saved in the browser, and in the account when logged in. */
export function WishlistPage({ options, accountList }: { options: Options; accountList: number[] }) {
  const ids = useList('wishlist')
  // Logged in: the account's list and this browser's list are joined.
  useEffect(() => {
    if (!accountList.length && !ids.length) return
    const merged = [...new Set([...accountList, ...ids])]
    if (merged.length !== ids.length) {
      localStorage.setItem('up_wishlist', JSON.stringify(merged))
      window.dispatchEvent(new CustomEvent('up-list', { detail: 'wishlist' as ListName }))
      void fetch('/api/store/account/wishlist', { method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ merge: merged }) }).catch(() => null)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [accountList.join(',')])
  const items = useProducts<Card>(ids)
  if (items === null) return <p className="text-muted-foreground">Loading…</p>
  if (!items.length)
    return (
      <p className="text-muted-foreground">
        Your wishlist is empty. Tap the heart on a product to save it here. <Link href="/shop" className="up-link underline">Browse the shop</Link>
      </p>
    )
  return (
    <div className="grid grid-cols-2 gap-4 md:gap-6 lg:grid-cols-4">
      {items.map((c) => (
        <ProductCard key={String(c.id)} product={c} options={options} />
      ))}
    </div>
  )
}

/** Compare up to four products side by side: price, rating, stock and specifications. */
export function ComparePage() {
  const ids = useList('compare')
  const items = useProducts<ProductView>(ids, true)
  if (items === null) return <p className="text-muted-foreground">Loading…</p>
  if (!items.length)
    return (
      <p className="text-muted-foreground">
        Nothing to compare yet. Use the compare button on up to four products. <Link href="/shop" className="up-link underline">Browse the shop</Link>
      </p>
    )
  const labels: string[] = []
  for (const p of items) for (const g of p.specs) for (const i of g.items) if (!labels.includes(i.label)) labels.push(i.label)
  const spec = (p: ProductView, label: string) => p.specs.flatMap((g) => g.items).find((i) => i.label === label)?.value || '–'
  const cell = 'border-b border-border p-3 align-top text-sm'
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[640px] border-collapse">
        <thead>
          <tr>
            <th className={cell} />
            {items.map((p) => (
              <th key={String(p.id)} className={`${cell} text-left`}>
                {p.images[0] && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={p.images[0].url} alt="" className="mb-2 aspect-square w-full max-w-[180px] rounded-[var(--radius)] object-cover" />
                )}
                <Link href={`/product/${p.slug}`} className="font-semibold hover:underline">
                  {p.title}
                </Link>
                <button type="button" onClick={() => toggleInList('compare', Number(p.id))} className="mt-1 block text-xs text-muted-foreground underline">
                  Remove
                </button>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          <tr>
            <th scope="row" className={`${cell} text-left font-normal text-muted-foreground`}>Price</th>
            {items.map((p) => (
              <td key={String(p.id)} className={cell}>
                {formatMoney(p.price, p.currency)}
                {p.priceRange ? ` – ${formatMoney(p.priceTo, p.currency)}` : ''}
              </td>
            ))}
          </tr>
          <tr>
            <th scope="row" className={`${cell} text-left font-normal text-muted-foreground`}>Rating</th>
            {items.map((p) => (
              <td key={String(p.id)} className={cell}>
                {p.ratingCount ? <Stars value={p.rating} count={p.ratingCount} small /> : '–'}
              </td>
            ))}
          </tr>
          <tr>
            <th scope="row" className={`${cell} text-left font-normal text-muted-foreground`}>Availability</th>
            {items.map((p) => (
              <td key={String(p.id)} className={cell}>
                {p.stock === 'in_stock' ? 'In stock' : p.stock === 'backorder' ? 'On backorder' : 'Out of stock'}
              </td>
            ))}
          </tr>
          <tr>
            <th scope="row" className={`${cell} text-left font-normal text-muted-foreground`}>Brand</th>
            {items.map((p) => (
              <td key={String(p.id)} className={cell}>
                {p.brand?.title || '–'}
              </td>
            ))}
          </tr>
          {labels.map((l) => (
            <tr key={l}>
              <th scope="row" className={`${cell} text-left font-normal text-muted-foreground`}>{l}</th>
              {items.map((p) => (
                <td key={String(p.id)} className={cell}>
                  {spec(p, l)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
