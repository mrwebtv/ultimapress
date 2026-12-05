import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import React from 'react'

import { ShopListing, type SearchParams } from '@/components/Store/ShopListing'
import { requireStore } from '@/store/front'

type Args = { params: Promise<{ slug: string }>; searchParams: Promise<SearchParams> }

export default async function TagPage({ params, searchParams }: Args) {
  const payload = await requireStore()
  const { slug } = await params
  const res = await payload.find({ collection: 'product-tags', where: { slug: { equals: decodeURIComponent(slug) } }, depth: 0, limit: 1, overrideAccess: true })
  const tag = res.docs[0]
  if (!tag) notFound()
  return <ShopListing payload={payload} searchParams={await searchParams} basePath={`/shop/tag/${tag.slug}`} fixed={{ tag: tag.id }} title={`Tagged “${tag.title}”`} />
}

export async function generateMetadata({ params }: Args): Promise<Metadata> {
  const { slug } = await params
  // Tag pages repeat the shop: kept out of search results.
  return { title: decodeURIComponent(slug), robots: { index: false, follow: true } }
}
