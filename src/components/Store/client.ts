'use client'

import { useEffect, useState } from 'react'

import { formatMoney } from '@/store/engine/money'

export { formatMoney }

/** The basket as the API returns it (see src/store/endpoints/cart.ts). */
export type CartState = {
  cart: { id: number; items: { id: string }[]; checkout: Record<string, unknown> } | null
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  quote: any
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  settings: any
  customer: { id: number; email: string; name?: string; rewardPoints?: number } | null
  added?: { title: string; quantity: number }
  error?: string
}

let current: CartState | null = null
let loading: Promise<CartState | null> | null = null
const listeners = new Set<(s: CartState | null) => void>()

const publish = (s: CartState | null) => {
  current = s
  listeners.forEach((l) => l(s))
}

/** Calls a store endpoint; updates every basket on the page when it returns one. */
export async function storeApi(path: string, body?: unknown, method = body === undefined ? 'GET' : 'POST'): Promise<CartState> {
  const r = await fetch(`/api/store/${path}`, {
    method,
    credentials: 'include',
    headers: body !== undefined && !(body instanceof FormData) ? { 'Content-Type': 'application/json' } : undefined,
    body: body === undefined ? undefined : body instanceof FormData ? body : JSON.stringify(body),
  })
  const data = await r.json().catch(() => ({}))
  if (!r.ok) return { ...(current || { cart: null, quote: null, settings: null, customer: null }), error: data.error || 'Something went wrong. Please try again.' }
  if (data && 'quote' in data) publish(data)
  return data
}

export function loadCart(force = false) {
  if (!force && current) return Promise.resolve(current)
  if (!loading) loading = storeApi('cart').finally(() => (loading = null)) as Promise<CartState | null>
  return loading
}

/** The basket, shared by every component on the page. */
export function useCart() {
  const [state, setState] = useState<CartState | null>(current)
  useEffect(() => {
    listeners.add(setState)
    void loadCart()
    return () => {
      listeners.delete(setState)
    }
  }, [])
  return state
}

export const cartCount = (s: CartState | null) =>
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  (s?.quote?.lines || []).reduce((t: number, l: any) => t + Number(l.quantity || 0), 0)

/** Lists kept in the browser: wishlist (also saved to the account), compare, recently viewed. */
export type ListName = 'wishlist' | 'compare' | 'recent'
const KEY = (n: ListName) => `up_${n}`
const LIMIT: Record<ListName, number> = { wishlist: 200, compare: 4, recent: 12 }

export function readList(n: ListName): number[] {
  if (typeof window === 'undefined') return []
  try {
    const v = JSON.parse(localStorage.getItem(KEY(n)) || '[]')
    return Array.isArray(v) ? v.filter((x) => Number.isInteger(x)).slice(0, LIMIT[n]) : []
  } catch {
    return []
  }
}

export function writeList(n: ListName, ids: number[]) {
  localStorage.setItem(KEY(n), JSON.stringify([...new Set(ids)].slice(0, LIMIT[n])))
  window.dispatchEvent(new CustomEvent('up-list', { detail: n }))
}

export function toggleInList(n: ListName, id: number): boolean {
  const list = readList(n)
  const has = list.includes(id)
  const next = has ? list.filter((x) => x !== id) : n === 'recent' ? [id, ...list] : [...list, id]
  if (!has && n === 'compare' && next.length > LIMIT.compare) next.shift()
  writeList(n, next)
  if (n === 'wishlist') {
    // Saved to the account too when logged in (ignored otherwise).
    void fetch('/api/store/account/wishlist', { method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ product: id, action: has ? 'remove' : 'add' }) }).catch(() => null)
  }
  return !has
}

export function useList(n: ListName) {
  const [list, setList] = useState<number[]>([])
  useEffect(() => {
    const sync = () => setList(readList(n))
    sync()
    const on = (e: Event) => (e as CustomEvent).detail === n && sync()
    window.addEventListener('up-list', on)
    window.addEventListener('storage', sync)
    return () => {
      window.removeEventListener('up-list', on)
      window.removeEventListener('storage', sync)
    }
  }, [n])
  return list
}

export function setCurrency(code: string) {
  document.cookie = `up_currency=${encodeURIComponent(code)}; Path=/; Max-Age=${365 * 86400}; SameSite=Lax${location.protocol === 'https:' ? '; Secure' : ''}`
  return storeApi('cart/update', { currency: code }).then(() => window.location.reload())
}
