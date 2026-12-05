import type { Metadata } from 'next'
import React from 'react'

import { ShopListing, type SearchParams } from '@/components/Store/ShopListing'
import { ShopData } from '@/components/Store/Seo'
import { requireStore } from '@/store/front'
import { getStoreSettings } from '@/store/settings'

export const dynamic = 'force-dynamic'

export default async function ShopPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const payload = await requireStore()
  const s = await getStoreSettings(payload)
  return (
    <>
      <ShopData name={s.shopTitle || 'Shop'} path="/shop" />
      <ShopListing payload={payload} searchParams={await searchParams} basePath="/shop" title={s.shopTitle || 'Shop'} intro={s.shopIntro} />
    </>
  )
}

export async function generateMetadata({ searchParams }: { searchParams: Promise<SearchParams> }): Promise<Metadata> {
  const payload = await requireStore()
  const s = await getStoreSettings(payload)
  const sp = await searchParams
  // Filtered and searched pages are not indexed separately (one canonical shop page).
  const filtered = Object.keys(sp).some((k) => k !== 'page')
  return {
    title: s.shopTitle || 'Shop',
    description: s.shopIntro || undefined,
    alternates: { canonical: '/shop' },
    ...(filtered ? { robots: { index: false, follow: true } } : {}),
  }
}
