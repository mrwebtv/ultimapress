import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import type { Payload } from 'payload'
import React, { cache } from 'react'

import { ShopListing, type SearchParams } from '@/components/Store/ShopListing'
import { ShopData } from '@/components/Store/Seo'
import { BreadcrumbData } from '@/components/Seo'
import { requireStore } from '@/store/front'
import { storeMeta } from '@/store/meta'

type Doc = Record<string, unknown>
type Args = { params: Promise<{ slug: string }>; searchParams: Promise<SearchParams> }

const find = cache(async (payload: Payload, slug: string) => {
  const res = await payload.find({ collection: 'brands', where: { slug: { equals: slug } }, depth: 1, limit: 1, overrideAccess: true })
  return (res.docs[0] as unknown as Doc) || null
})

export default async function BrandPage({ params, searchParams }: Args) {
  const payload = await requireStore()
  const { slug } = await params
  const brand = await find(payload, decodeURIComponent(slug))
  if (!brand) notFound()
  const path = `/shop/brand/${brand.slug}`
  return (
    <>
      <ShopData name={String(brand.title)} path={path} />
      <BreadcrumbData trail={[{ name: 'Home', path: '/' }, { name: 'Shop', path: '/shop' }, { name: String(brand.title), path }]} />
      <ShopListing payload={payload} searchParams={await searchParams} basePath={path} fixed={{ brand: [brand.id as number] }} title={String(brand.title)} intro={brand.description as string} />
    </>
  )
}

export async function generateMetadata({ params, searchParams }: Args): Promise<Metadata> {
  const payload = await requireStore()
  const { slug } = await params
  const brand = await find(payload, decodeURIComponent(slug))
  if (!brand) return {}
  return storeMeta(brand, `/shop/brand/${brand.slug}`, Object.keys(await searchParams).some((k) => k !== 'page'))
}
