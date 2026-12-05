import type { Metadata } from 'next'
import { draftMode } from 'next/headers'
import { notFound } from 'next/navigation'
import type { Payload } from 'payload'
import React, { cache } from 'react'

import { BreadcrumbData } from '@/components/Seo'
import RichText from '@/components/RichText'
import { LivePreviewListener } from '@/components/LivePreviewListener'
import { PayloadRedirects } from '@/components/PayloadRedirects'
import { ProductCard } from '@/components/Store/ProductCard'
import { ProductDetail } from '@/components/Store/ProductDetail'
import { ProductData } from '@/components/Store/Seo'
import { Reviews } from '@/components/Store/Reviews'
import { RecentlyViewed } from '@/components/Store/SavedLists'
import { displayRules, productCard, productView } from '@/store/catalogue'
import { requireStore, viewContext } from '@/store/front'
import { storeMeta } from '@/store/meta'
import { getStoreSettings } from '@/store/settings'

type Doc = Record<string, unknown>
type Args = { params: Promise<{ slug: string }> }

const findProduct = cache(async (payload: Payload, slug: string, draft: boolean) => {
  const res = await payload.find({
    collection: 'products',
    where: draft ? { slug: { equals: slug } } : { and: [{ slug: { equals: slug } }, { _status: { equals: 'published' } }] },
    draft,
    depth: 2,
    limit: 1,
    overrideAccess: true,
  })
  return (res.docs[0] as unknown as Doc) || null
})

export default async function ProductPage({ params }: Args) {
  const payload = await requireStore()
  const { isEnabled: draft } = await draftMode()
  const { slug } = await params
  const decoded = decodeURIComponent(slug)
  const doc = await findProduct(payload, decoded, draft)
  if (!doc) return <PayloadRedirects url={`/product/${decoded}`} />

  const s = await getStoreSettings(payload)
  const ctx = await viewContext()
  const product = await productView(payload, doc, ctx)
  const rules = await displayRules(payload, ctx)
  const cardOptions = { wishlist: s.enableWishlist !== false, compare: s.enableCompare !== false, suffix: rules.suffix }

  // Upsells, then related (chosen, or from the same categories).
  const rel = (v: unknown) => ((v as unknown[]) || []).filter((x) => x && typeof x === 'object' && (x as Doc)._status === 'published') as Doc[]
  const upsells = rel(doc.upsells).map((d) => productCard(rules, ctx, d))
  let related = rel(doc.relatedProducts)
  if (!related.length && product.categories.length) {
    const catIds = ((doc.categories as unknown[]) || []).map((c) => (c && typeof c === 'object' ? (c as Doc).id : c))
    const res = await payload.find({ collection: 'products', where: { and: [{ categories: { in: catIds } }, { id: { not_equals: doc.id } }, { _status: { equals: 'published' } }] }, depth: 1, limit: 4, sort: '-totalSales', overrideAccess: true })
    related = res.docs as unknown as Doc[]
  }
  const relatedCards = related.slice(0, 8).map((d) => productCard(rules, ctx, d))

  const reviewsOn = s.enableReviews !== false
  const reviews = reviewsOn
    ? ((await payload.find({ collection: 'product-reviews', where: { and: [{ product: { equals: doc.id } }, { status: { equals: 'approved' } }] }, sort: '-createdAt', depth: 1, limit: 50, overrideAccess: true })).docs as unknown as Doc[])
    : []
  const reviewList = reviews.map((r) => ({
    id: String(r.id),
    rating: Number(r.rating || 0),
    title: String(r.title || ''),
    body: String(r.body || ''),
    name: String(r.authorName || 'Customer'),
    date: String(r.createdAt || ''),
    verified: Boolean(r.verified),
    reply: String(r.reply || ''),
    photos: ((r.photos as unknown[]) || []).map((p) => (p && typeof p === 'object' ? `/api/store/review-photo/${(p as Doc).id}` : `/api/store/review-photo/${p}`)),
  }))

  const crumbs = [{ name: 'Home', path: '/' }, { name: s.shopTitle || 'Shop', path: '/shop' }, ...(product.categories[0] ? [{ name: product.categories[0].title, path: `/shop/category/${product.categories[0].slug}` }] : []), { name: product.title, path: `/product/${product.slug}` }]
  return (
    <article className="container py-10 md:py-14">
      {draft && <LivePreviewListener />}
      <PayloadRedirects disableNotFound url={`/product/${decoded}`} />
      <ProductData product={product} reviews={reviewList} />
      <BreadcrumbData trail={crumbs} />
      <nav aria-label="Breadcrumb" className="mb-6 text-sm text-muted-foreground">
        {crumbs.slice(0, -1).map((c) => (
          <React.Fragment key={c.path}>
            <a href={c.path} className="hover:underline">
              {c.name}
            </a>
            <span aria-hidden> / </span>
          </React.Fragment>
        ))}
        <span aria-current="page">{product.title}</span>
      </nav>

      <ProductDetail product={product} settings={{ wishlist: cardOptions.wishlist, compare: cardOptions.compare }} />

      <div className="mt-14 grid gap-12 lg:grid-cols-[1fr_360px]">
        <div className="min-w-0">
          {Boolean(doc.description) && (
            <section className="mb-12">
              <h2 className="up-heading mb-4 text-2xl font-semibold">Description</h2>
              <RichText data={doc.description as never} enableGutter={false} className="max-w-none" />
            </section>
          )}
          {product.specs.length > 0 && (
            <section className="mb-12">
              <h2 className="up-heading mb-4 text-2xl font-semibold">Specifications</h2>
              {product.specs.map((g) => (
                <table key={g.group} className="mb-6 w-full border-collapse text-sm">
                  {g.group && <caption className="mb-2 text-left font-semibold">{g.group}</caption>}
                  <tbody>
                    {g.items.map((i) => (
                      <tr key={i.label} className="border-b border-border">
                        <th scope="row" className="w-1/3 py-2 pr-4 text-left font-normal text-muted-foreground">
                          {i.label}
                        </th>
                        <td className="py-2">{i.value}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ))}
            </section>
          )}
          {reviewsOn && <Reviews productId={Number(product.id)} rating={product.rating} count={product.ratingCount} reviews={reviewList} />}
        </div>
        <aside>
          {(product.weight || product.dimensions) && (
            <div className="mb-8 rounded-[var(--radius)] border border-border p-5 text-sm">
              <h2 className="mb-2 font-semibold">Details</h2>
              {product.weight ? <p>Weight: {product.weight} {s.weightUnit || 'kg'}</p> : null}
              {product.dimensions ? <p>Size: {product.dimensions} {s.dimensionUnit || 'cm'}</p> : null}
            </div>
          )}
        </aside>
      </div>

      {upsells.length > 0 && (
        <section className="mt-16">
          <h2 className="up-heading mb-6 text-2xl font-semibold">You may also like</h2>
          <div className="grid grid-cols-2 gap-4 md:gap-6 lg:grid-cols-4">
            {upsells.map((c) => (
              <ProductCard key={String(c.id)} product={c} options={cardOptions} />
            ))}
          </div>
        </section>
      )}
      {relatedCards.length > 0 && (
        <section className="mt-16">
          <h2 className="up-heading mb-6 text-2xl font-semibold">Related products</h2>
          <div className="grid grid-cols-2 gap-4 md:gap-6 lg:grid-cols-4">
            {relatedCards.map((c) => (
              <ProductCard key={String(c.id)} product={c} options={cardOptions} />
            ))}
          </div>
        </section>
      )}
      <RecentlyViewed exclude={Number(product.id)} options={cardOptions} />
    </article>
  )
}

export async function generateMetadata({ params }: Args): Promise<Metadata> {
  const payload = await requireStore()
  const { isEnabled: draft } = await draftMode()
  const { slug } = await params
  const doc = await findProduct(payload, decodeURIComponent(slug), draft)
  if (!doc) return {}
  return storeMeta({ ...doc, meta: { ...((doc.meta as object) || {}), description: (doc.meta as { description?: string } | undefined)?.description || doc.shortDescription } }, `/product/${doc.slug}`)
}
