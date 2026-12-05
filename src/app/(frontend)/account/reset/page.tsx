import type { Metadata } from 'next'
import React from 'react'

import { ResetForm } from '@/components/Store/Account'
import { requireStore } from '@/store/front'

export default async function Reset({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireStore()
  const { token = '' } = await searchParams
  return (
    <div className="container py-10 md:py-16">
      <ResetForm token={token.slice(0, 200)} />
    </div>
  )
}

export const metadata: Metadata = { title: 'Choose a new password', robots: { index: false, follow: false } }
