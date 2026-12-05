'use client'

import React, { useEffect, useRef, useState } from 'react'

import type { ProductView } from '@/store/catalogue'

import { ProductDetail } from './ProductDetail'

/** A product in a dialog, without leaving the shop page. */
export function QuickView({ slug, onClose }: { slug: string; onClose: () => void }) {
  const [product, setProduct] = useState<ProductView | null>(null)
  const [settings, setSettings] = useState({ wishlist: true, compare: true })
  const [error, setError] = useState('')
  const ref = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    ref.current?.showModal()
    let off = false
    Promise.all([
      fetch(`/api/store/product/${encodeURIComponent(slug)}`, { credentials: 'include' }).then((r) => (r.ok ? r.json() : Promise.reject(new Error()))),
      fetch('/api/store/config').then((r) => (r.ok ? r.json() : {})) as Promise<{ enableWishlist?: boolean; enableCompare?: boolean }>,
    ])
      .then(([p, s]: [ProductView, { enableWishlist?: boolean; enableCompare?: boolean }]) => {
        if (off) return
        setProduct(p)
        setSettings({ wishlist: s.enableWishlist !== false, compare: s.enableCompare !== false })
      })
      .catch(() => !off && setError('This product could not be loaded.'))
    return () => {
      off = true
    }
  }, [slug])

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => e.target === ref.current && ref.current?.close()}
      className="w-[min(960px,94vw)] max-h-[92vh] overflow-auto rounded-[var(--radius)] border border-border bg-background p-0 text-foreground backdrop:bg-black/50"
    >
      <div className="relative p-6 md:p-8">
        <button type="button" aria-label="Close" onClick={() => ref.current?.close()} className="absolute right-3 top-3 flex h-9 w-9 items-center justify-center rounded-full border border-border bg-card">
          ✕
        </button>
        {product ? <ProductDetail product={product} settings={settings} compact /> : <p className="py-16 text-center text-muted-foreground">{error || 'Loading…'}</p>}
      </div>
    </dialog>
  )
}
