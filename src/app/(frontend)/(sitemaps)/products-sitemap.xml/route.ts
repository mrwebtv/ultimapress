import { getServerSideSitemap } from 'next-sitemap'
import { getPayload } from 'payload'
import config from '@payload-config'
import { unstable_cache } from 'next/cache'

import { getServerSideURL } from '@/utilities/getURL'
import { isStoreEnabled } from '@/store/enabled'

type Doc = Record<string, unknown>

/** Shop, categories, brands and every published product (with its main photo). */
const getProductsSitemap = unstable_cache(
  async () => {
    const payload = await getPayload({ config })
    const SITE_URL = getServerSideURL()
    const now = new Date().toISOString()
    const entries: { loc: string; lastmod: string; images?: { loc: URL }[] }[] = [{ loc: `${SITE_URL}/shop`, lastmod: now }]
    for (const collection of ['product-categories', 'brands'] as const) {
      const res = await payload.find({ collection, depth: 0, limit: 5000, pagination: false, overrideAccess: true, where: { 'meta.noindex': { not_equals: true } }, select: { slug: true, updatedAt: true } })
      const base = collection === 'brands' ? 'brand' : 'category'
      for (const d of res.docs as unknown as Doc[]) if (d.slug) entries.push({ loc: `${SITE_URL}/shop/${base}/${d.slug}`, lastmod: String(d.updatedAt || now) })
    }
    // Page by page, so tens of thousands of products are fine.
    let page = 1
    for (;;) {
      const res = await payload.find({
        collection: 'products',
        depth: 1,
        limit: 1000,
        page,
        overrideAccess: true,
        where: { and: [{ _status: { equals: 'published' } }, { 'meta.noindex': { not_equals: true } }] },
        select: { slug: true, updatedAt: true, gallery: true },
      })
      for (const d of res.docs as unknown as Doc[]) {
        if (!d.slug) continue
        const first = ((d.gallery as unknown[]) || [])[0] as Doc | undefined
        const url = first && typeof first === 'object' ? String(first.url || '') : ''
        entries.push({
          loc: `${SITE_URL}/product/${d.slug}`,
          lastmod: String(d.updatedAt || now),
          ...(url ? { images: [{ loc: new URL(/^https?:/.test(url) ? url : `${SITE_URL}${url}`) }] } : {}),
        })
      }
      if (!res.hasNextPage || page >= 50) break
      page++
    }
    return entries
  },
  ['products-sitemap'],
  { tags: ['products-sitemap'], revalidate: 3600 },
)

export async function GET() {
  const payload = await getPayload({ config })
  if (!(await isStoreEnabled(payload))) return new Response('Not found', { status: 404 })
  return getServerSideSitemap(await getProductsSitemap())
}
