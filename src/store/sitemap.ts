import { getPayload } from 'payload'
import config from '@payload-config'
import { unstable_cache } from 'next/cache'

import { getServerSideURL } from '@/utilities/getURL'

type Doc = Record<string, unknown>

/** Products per sitemap file: big shops get several (?page=2, ?page=3...), listed in /sitemap.xml. */
export const PRODUCTS_PER_SITEMAP = 5000

const published = { and: [{ _status: { equals: 'published' } }, { 'meta.noindex': { not_equals: true } }] }

/** How many product sitemap files the shop needs. */
export async function productSitemapPages(): Promise<number> {
  const payload = await getPayload({ config })
  const { totalDocs } = await payload.count({ collection: 'products', overrideAccess: true, where: published as never })
  return Math.max(1, Math.ceil(totalDocs / PRODUCTS_PER_SITEMAP))
}

/** Page 1: the shop, categories and brands, then products; each page holds up to 5,000 products (with their main photo). */
export const getProductsSitemap = (page: number) =>
  unstable_cache(
    async () => {
      const payload = await getPayload({ config })
      const SITE_URL = getServerSideURL()
      const now = new Date().toISOString()
      const entries: { loc: string; lastmod: string; images?: { loc: URL }[] }[] = []
      if (page === 1) {
        entries.push({ loc: `${SITE_URL}/shop`, lastmod: now })
        for (const collection of ['product-categories', 'brands'] as const) {
          const res = await payload.find({ collection, depth: 0, limit: 5000, pagination: false, overrideAccess: true, where: { 'meta.noindex': { not_equals: true } }, select: { slug: true, updatedAt: true } })
          const base = collection === 'brands' ? 'brand' : 'category'
          for (const d of res.docs as unknown as Doc[]) if (d.slug) entries.push({ loc: `${SITE_URL}/shop/${base}/${d.slug}`, lastmod: String(d.updatedAt || now) })
        }
      }
      const res = await payload.find({
        collection: 'products',
        depth: 0,
        limit: PRODUCTS_PER_SITEMAP,
        page,
        sort: 'id',
        overrideAccess: true,
        where: published as never,
        select: { slug: true, updatedAt: true, gallery: true },
      })
      // Main photos in one query, not one per product.
      const firstIds = [...new Set((res.docs as unknown as Doc[]).map((d) => ((d.gallery as unknown[]) || [])[0]).filter(Boolean).map((m) => (typeof m === 'object' ? (m as Doc).id : m)))]
      const media = firstIds.length
        ? ((await payload.find({ collection: 'media', where: { id: { in: firstIds } }, depth: 0, limit: firstIds.length, pagination: false, overrideAccess: true, select: { url: true } })).docs as unknown as Doc[])
        : []
      const urlById = new Map(media.map((m) => [String(m.id), String(m.url || '')]))
      for (const d of res.docs as unknown as Doc[]) {
        if (!d.slug) continue
        const first = ((d.gallery as unknown[]) || [])[0]
        const url = first ? urlById.get(String(typeof first === 'object' ? (first as Doc).id : first)) || '' : ''
        entries.push({
          loc: `${SITE_URL}/product/${d.slug}`,
          lastmod: String(d.updatedAt || now),
          ...(url ? { images: [{ loc: new URL(/^https?:/.test(url) ? url : `${SITE_URL}${url}`) }] } : {}),
        })
      }
      return entries
    },
    ['products-sitemap', String(page)],
    { tags: ['products-sitemap'], revalidate: 3600 },
  )()

