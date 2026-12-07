import { getServerSideSitemap } from 'next-sitemap'
import { getPayload, type CollectionSlug, type Where } from 'payload'
import config from '@payload-config'
import { unstable_cache } from 'next/cache'
import { getServerSideURL } from '@/utilities/getURL'
import siteFeatures from '@/features'

/** The site's own features' pages (src/features/index.ts, sitemap): published documents only. */
const getFeaturesSitemap = unstable_cache(
  async () => {
    const payload = await getPayload({ config })
    const SITE_URL = getServerSideURL()
    const dateFallback = new Date().toISOString()
    const out: { loc: string; lastmod: string }[] = []

    for (const entry of siteFeatures.sitemap ?? []) {
      const collection = payload.collections[entry.collection as CollectionSlug]
      if (!collection) continue
      const where: Where = collection.config.versions?.drafts ? { _status: { equals: 'published' } } : {}
      try {
        const results = await payload.find({
          collection: entry.collection as CollectionSlug,
          overrideAccess: false,
          draft: false,
          depth: 0,
          limit: 5000,
          pagination: false,
          where,
        })
        for (const doc of results.docs as { slug?: unknown; updatedAt?: string }[]) {
          if (typeof doc.slug !== 'string' || !doc.slug) continue
          out.push({ loc: `${SITE_URL}${entry.prefix}${doc.slug}`, lastmod: doc.updatedAt || dateFallback })
        }
      } catch {
        // A collection the public cannot read stays out.
      }
    }
    return out
  },
  ['features-sitemap'],
  // Feature collections have no refresh hook of their own, so the list is made again every 10 minutes.
  { tags: ['features-sitemap'], revalidate: 600 },
)

export async function GET() {
  return getServerSideSitemap(await getFeaturesSitemap())
}
