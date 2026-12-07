import { getServerSideSitemap } from 'next-sitemap'
import { getPayload } from 'payload'
import config from '@payload-config'

import { isStoreEnabled } from '@/store/enabled'
import { getProductsSitemap } from '@/store/sitemap'

/** Shop, categories, brands and published products; big shops get several pages (?page=2...). */
export async function GET(req: Request) {
  const payload = await getPayload({ config })
  if (!(await isStoreEnabled(payload))) return new Response('Not found', { status: 404 })
  const page = Math.max(1, Math.min(1000, Math.floor(Number(new URL(req.url).searchParams.get('page')) || 1)))
  return getServerSideSitemap(await getProductsSitemap(page))
}
