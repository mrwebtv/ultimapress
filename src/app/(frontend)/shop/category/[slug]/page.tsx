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
  const res = await payload.find({ collection: 'product-categories', where: { slug: { equals: slug } }, depth: 1, limit: 1, overrideAccess: true })
  return (res.docs[0] as unknown as Doc) || null
})

export default async function CategoryPage({ params, searchParams }: Args) {
  const payload = await requireStore()
  const { slug } = await params
  const cat = await find(payload, decodeURIComponent(slug))
  if (!cat) notFound()
  // The category and every subcategory below it.
  const below = await payload.find({ collection: 'product-categories', where: { 'breadcrumbs.doc': { equals: cat.id } }, depth: 0, limit: 500, overrideAccess: true, select: { title: true } })
  const ids = [...new Set([cat.id, ...below.docs.map((d) => d.id)])] as number[]
  const trail = ((cat.breadcrumbs as Doc[]) || []).map((b) => ({ name: String(b.label || ''), path: `/shop/category/${String(b.url || '').split('/').pop()}` }))
  return (
    <>
      <ShopData name={String(cat.title)} path={`/shop/category/${cat.slug}`} />
      <BreadcrumbData trail={[{ name: 'Home', path: '/' }, { name: 'Shop', path: '/shop' }, ...(trail.length ? trail : [{ name: String(cat.title), path: `/shop/category/${cat.slug}` }])]} />
      <ShopListing payload={payload} searchParams={await searchParams} basePath={`/shop/category/${cat.slug}`} fixed={{ category: ids }} title={String(cat.title)} intro={cat.description as string} />
    </>
  )
}

export async function generateMetadata({ params, searchParams }: Args): Promise<Metadata> {
  const payload = await requireStore()
  const { slug } = await params
  const cat = await find(payload, decodeURIComponent(slug))
  if (!cat) return {}
  return storeMeta(cat, `/shop/category/${cat.slug}`, Object.keys(await searchParams).some((k) => k !== 'page'))
}
