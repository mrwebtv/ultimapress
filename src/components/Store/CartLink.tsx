'use client'

import Link from 'next/link'
import React from 'react'

import { cartCount, useCart } from './client'

const BagIcon = () => (
  <svg aria-hidden viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M5 8h14l-1 12H6z" />
    <path d="M9 8V6a3 3 0 0 1 6 0v2" />
  </svg>
)

/** The basket in the header, with how many items are in it. Rendered only while the shop is on. */
export function CartLink({ floating = false }: { floating?: boolean }) {
  const state = useCart()
  const count = cartCount(state)
  return (
    <Link
      href="/cart"
      aria-label={`Basket, ${count} ${count === 1 ? 'item' : 'items'}`}
      className={floating ? 'fixed bottom-5 right-5 z-40 flex h-14 w-14 items-center justify-center rounded-full text-white shadow-lg' : 'relative inline-flex items-center text-primary'}
      style={floating ? { background: 'var(--up-primary)' } : undefined}
    >
      <BagIcon />
      {count > 0 && (
        <span className={`absolute flex min-w-5 items-center justify-center rounded-full px-1 text-[11px] font-bold text-white ${floating ? '-right-1 -top-1 h-6 min-w-6' : '-right-2.5 -top-2 h-5'}`} style={{ background: 'var(--up-accent)' }}>
          {count > 99 ? '99+' : count}
        </span>
      )}
    </Link>
  )
}

/** Account link next to the basket. */
export function AccountLink() {
  return (
    <Link href="/account" aria-label="My account" className="inline-flex items-center text-primary">
      <svg aria-hidden viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
        <circle cx="12" cy="8" r="4" />
        <path d="M4 21a8 8 0 0 1 16 0" />
      </svg>
    </Link>
  )
}
