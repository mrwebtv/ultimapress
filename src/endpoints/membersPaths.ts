import type { Endpoint } from 'payload'

import { getSiteSettings } from '@/utilities/getSiteSettings'

/**
 * GET /api/up/members-paths — the addresses of published members-only pages and posts, so
 * src/proxy.ts can send them to /members-only/... Only addresses, never content.
 */
export const membersPathsEndpoint: Endpoint = {
  // up-security: public by design: lists only the addresses of published members-only pages and posts (no content); the site's own proxy reads it.
  path: '/up/members-paths',
  method: 'get',
  handler: async (req) => {
    const paths: string[] = []
    try {
      const settings = await getSiteSettings()
      for (const collection of ['pages', 'posts'] as const) {
        if (collection === 'posts' && settings.enableBlog === false) continue
        const res = await req.payload.find({
          collection,
          where: { and: [{ audience: { equals: 'members' } }, { _status: { equals: 'published' } }] },
          select: { slug: true },
          depth: 0,
          limit: 5000,
          pagination: false,
          overrideAccess: true,
        })
        for (const d of res.docs as { slug?: string | null }[]) {
          if (d.slug) paths.push(collection === 'posts' ? `/posts/${d.slug}` : `/${d.slug}`)
        }
      }
    } catch {
      /* none */
    }
    return Response.json({ paths }, { headers: { 'Cache-Control': 'no-store' } })
  },
}
