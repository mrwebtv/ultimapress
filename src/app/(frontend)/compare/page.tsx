import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import React from 'react'

import { ComparePage } from '@/components/Store/SavedLists'
import { requireStore } from '@/store/front'
import { getStoreSettings } from '@/store/settings'

export default async function Compare() {
  const payload = await requireStore()
  const s = await getStoreSettings(payload)
  if (s.enableCompare === false) notFound()
  return (
    <div className="container py-10 md:py-14">
      <h1 className="up-heading mb-8 text-3xl font-semibold md:text-4xl">Compare products</h1>
      <ComparePage />
    </div>
  )
}

export const metadata: Metadata = { title: 'Compare products', robots: { index: false, follow: true } }
