import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import React from 'react'

import { WishlistPage } from '@/components/Store/SavedLists'
import { currentShopCustomer, requireStore } from '@/store/front'
import { getStoreSettings } from '@/store/settings'

export const dynamic = 'force-dynamic'

export default async function Wishlist() {
  const payload = await requireStore()
  const s = await getStoreSettings(payload)
  if (s.enableWishlist === false) notFound()
  const customer = await currentShopCustomer()
  const accountList = ((customer?.wishlist as unknown[]) || []).map((x) => Number(x && typeof x === 'object' ? (x as { id: number }).id : x)).filter(Boolean)
  return (
    <div className="container py-10 md:py-14">
      <h1 className="up-heading mb-8 text-3xl font-semibold md:text-4xl">Wishlist</h1>
      <WishlistPage options={{ wishlist: true, compare: s.enableCompare !== false }} accountList={accountList} />
    </div>
  )
}

export const metadata: Metadata = { title: 'Wishlist', robots: { index: false, follow: true } }
