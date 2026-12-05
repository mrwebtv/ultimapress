import type { Metadata } from 'next'
import React from 'react'

import { CartPage } from '@/components/Store/Cart'
import { requireStore } from '@/store/front'
import { getStoreSettings } from '@/store/settings'

export const dynamic = 'force-dynamic'

export default async function Cart() {
  const payload = await requireStore()
  const s = await getStoreSettings(payload)
  return (
    <div className="container py-10 md:py-14">
      <h1 className="up-heading mb-8 text-3xl font-semibold md:text-4xl">Your basket</h1>
      <CartPage options={{ wishlist: s.enableWishlist !== false, compare: s.enableCompare !== false }} />
    </div>
  )
}

export const metadata: Metadata = { title: 'Basket', robots: { index: false, follow: false } }
