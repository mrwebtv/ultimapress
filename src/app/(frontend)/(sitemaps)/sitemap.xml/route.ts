import { getServerSideURL } from '@/utilities/getURL'
import { getSiteSettings } from '@/utilities/getSiteSettings'

/** Sitemap index pointing at the pages and posts sitemaps (and the shop's, while the Store is on). */
export async function GET() {
  const site = getServerSideURL()
  let store = false
  try {
    store = Boolean((await getSiteSettings()).enableStore)
  } catch {
    store = false
  }
  const maps = ['pages-sitemap.xml', 'posts-sitemap.xml', ...(store ? ['products-sitemap.xml'] : [])]
  const xml = `<?xml version="1.0" encoding="UTF-8"?><sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${maps.map((m) => `<sitemap><loc>${site}/${m}</loc></sitemap>`).join('')}</sitemapindex>`
  return new Response(xml, { headers: { 'Content-Type': 'application/xml; charset=utf-8' } })
}
