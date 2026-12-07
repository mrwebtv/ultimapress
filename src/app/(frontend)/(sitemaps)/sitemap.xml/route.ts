import { getServerSideURL } from '@/utilities/getURL'
import { getSiteSettings } from '@/utilities/getSiteSettings'
import siteFeatures from '@/features'
import { productSitemapPages } from '@/store/sitemap'

/** One file per 5,000 products. */
async function productSitemapFiles() {
  const pages = await productSitemapPages().catch(() => 1)
  return Array.from({ length: pages }, (_, i) => (i === 0 ? 'products-sitemap.xml' : `products-sitemap.xml?page=${i + 1}`))
}

/** Sitemap index pointing at the pages and posts sitemaps (and the shop's, while the Store is on). */
export async function GET() {
  const site = getServerSideURL()
  let store = false
  try {
    store = Boolean((await getSiteSettings()).enableStore)
  } catch {
    store = false
  }
  const maps = ['pages-sitemap.xml', 'posts-sitemap.xml', ...(store ? await productSitemapFiles() : []),
    // The site's own features (src/features/index.ts, sitemap)
    ...(siteFeatures.sitemap?.length ? ['features-sitemap.xml'] : []),
  ]
  const xml = `<?xml version="1.0" encoding="UTF-8"?><sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${maps.map((m) => `<sitemap><loc>${site}/${m.replace(/&/g, '&amp;')}</loc></sitemap>`).join('')}</sitemapindex>`
  return new Response(xml, { headers: { 'Content-Type': 'application/xml; charset=utf-8' } })
}
