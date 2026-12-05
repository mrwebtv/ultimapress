import type { Metadata } from 'next'

import { generateMeta } from '@/utilities/generateMeta'

/**
 * Page metadata for products, categories and brands, from their SEO tab (title,
 * description, share image, canonical, noindex) exactly like pages and posts.
 */
export async function storeMeta(doc: Record<string, unknown>, path: string, filtered = false): Promise<Metadata> {
  const meta = await generateMeta({ doc: doc as never, path })
  if (!(doc.meta as { image?: unknown } | undefined)?.image) {
    // No share image chosen: the first product photo or the category / brand image.
    const first = ((doc.gallery as unknown[]) || [])[0] || doc.image || doc.logo
    const url = first && typeof first === 'object' ? (first as { url?: string }).url : null
    if (url && meta.openGraph) meta.openGraph = { ...meta.openGraph, images: [{ url }] }
  }
  if (filtered) meta.robots = { index: false, follow: true }
  return meta
}
