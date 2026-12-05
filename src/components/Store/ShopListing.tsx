import Link from 'next/link'
import type { Payload } from 'payload'
import React from 'react'

import { displayRules, productCard, shopWhere, SORTS, type ShopQuery } from '@/store/catalogue'
import { getStoreSettings, storeCurrencies } from '@/store/settings'
import { viewContext } from '@/store/front'

import { AutoSubmit } from './AutoSubmit'
import { ProductCard } from './ProductCard'

type Doc = Record<string, unknown>
type ID = number | string
export type SearchParams = Record<string, string | string[] | undefined>

const many = (v: string | string[] | undefined) => (Array.isArray(v) ? v : v ? v.split(',') : []).map((x) => x.trim()).filter(Boolean)
const ids = (v: string | string[] | undefined) => many(v).filter((x) => /^\d{1,12}$/.test(x)).map(Number).slice(0, 50)

/**
 * The product grid with search, filters (category, brand, attributes, price, stock, sale),
 * sorting and pages. Filters are a plain form, so it works without JavaScript and every
 * filtered page has its own address.
 */
export async function ShopListing({
  payload,
  searchParams,
  basePath,
  fixed = {},
  title,
  intro,
}: {
  payload: Payload
  searchParams: SearchParams
  basePath: string
  fixed?: Partial<ShopQuery>
  title: string
  intro?: string | null
}) {
  const s = await getStoreSettings(payload)
  const ctx = await viewContext()
  const rules = await displayRules(payload, ctx)
  const currencies = storeCurrencies(s)
  const cur = currencies.find((c) => c.code === rules.currency.code) || currencies[0]
  const one = (k: string) => {
    const v = searchParams[k]
    return Array.isArray(v) ? v[0] : v
  }

  // Attribute filters: o=<optionId> grouped by attribute.
  const [attrTypes, cats, brands] = await Promise.all([
    payload.find({ collection: 'variantTypes', where: { filterable: { not_equals: false } }, depth: 0, limit: 20, sort: 'order', overrideAccess: true }),
    payload.find({ collection: 'product-categories', depth: 0, limit: 300, sort: 'order', overrideAccess: true }),
    payload.find({ collection: 'brands', depth: 0, limit: 300, sort: 'title', overrideAccess: true }),
  ])
  const typeIds = (attrTypes.docs as unknown as Doc[]).map((t) => t.id as ID)
  const attrOptions = typeIds.length
    ? ((await payload.find({ collection: 'variantOptions', where: { variantType: { in: typeIds } }, depth: 0, limit: 1000, sort: 'order', overrideAccess: true })).docs as unknown as Doc[])
    : []
  const chosenOptions = new Set(ids(searchParams.o).map(String))
  const optionGroups = typeIds
    .map((t) => attrOptions.filter((o) => chosenOptions.has(String(o.id)) && String(typeof o.variantType === 'object' ? (o.variantType as Doc).id : o.variantType) === String(t)).map((o) => o.id as ID))
    .filter((g) => g.length)

  // Prices typed in the visitor's currency are compared in the store currency.
  const toBase = (v?: string) => (v && Number(v) > 0 ? Number(v) / (cur.rate || 1) : undefined)
  const sortKey = SORTS.some((x) => x.value === one('sort')) ? (one('sort') as string) : 'default'
  const page = Math.max(1, Math.min(500, Number(one('page')) || 1))
  const perPage = Math.max(4, Math.min(96, Number(s.productsPerPage) || 24))

  const chosenCats = ids(searchParams.category)
  const q: ShopQuery = {
    q: (one('q') || '').slice(0, 100),
    category: fixed.category || (chosenCats.length ? chosenCats : undefined),
    brand: fixed.brand || ids(searchParams.brand),
    tag: fixed.tag,
    options: optionGroups,
    min: toBase(one('min')),
    max: toBase(one('max')),
    inStock: one('stock') === '1',
    onSale: one('sale') === '1',
  }
  const result = await payload.find({
    collection: 'products',
    where: shopWhere(q, s),
    sort: SORTS.find((x) => x.value === sortKey)!.sort,
    page,
    limit: perPage,
    depth: 1,
    overrideAccess: true,
    select: {
      title: true,
      slug: true,
      productType: true,
      gallery: true,
      price: true,
      salePrice: true,
      saleStart: true,
      saleEnd: true,
      groupPrices: true,
      tierPrices: true,
      taxClass: true,
      priceFrom: true,
      priceTo: true,
      inStock: true,
      manageStock: true,
      inventory: true,
      backorders: true,
      ratingAverage: true,
      ratingCount: true,
      externalUrl: true,
      externalButtonText: true,
      customOptions: true,
      shortDescription: true,
    },
  })
  const cards = (result.docs as unknown as Doc[]).map((d) => productCard(rules, ctx, d))
  const options = { wishlist: s.enableWishlist !== false, compare: s.enableCompare !== false, suffix: rules.suffix }

  const link = (changes: Record<string, string | null>) => {
    const p = new URLSearchParams()
    for (const [k, v] of Object.entries(searchParams)) for (const x of Array.isArray(v) ? v : v ? [v] : []) p.append(k, x)
    for (const [k, v] of Object.entries(changes)) {
      p.delete(k)
      if (v) p.set(k, v)
    }
    const qs = p.toString()
    return `${basePath}${qs ? `?${qs}` : ''}`
  }

  const topCats = (cats.docs as unknown as Doc[]).filter((c) => !c.parent)
  const childrenOf = (id: ID) => (cats.docs as unknown as Doc[]).filter((c) => c.parent && String(typeof c.parent === 'object' ? (c.parent as Doc).id : c.parent) === String(id))
  const box = 'rounded-[var(--radius)] border border-border bg-background px-3 py-2 text-sm'
  const active = Boolean(q.q || chosenCats.length || q.brand?.length || optionGroups.length || q.min || q.max || q.inStock || q.onSale)

  return (
    <div className="container py-10 md:py-14">
      <header className="mb-8">
        <h1 className="up-heading text-3xl font-semibold md:text-4xl">{title}</h1>
        {intro && <p className="mt-3 max-w-2xl whitespace-pre-line text-muted-foreground">{intro}</p>}
      </header>
      <form method="get" action={basePath} className="grid gap-8 lg:grid-cols-[260px_1fr]">
        <AutoSubmit />
        <aside className="flex flex-col gap-6" aria-label="Filters">
          <div>
            <label htmlFor="shop-q" className="mb-1.5 block text-sm font-semibold">
              Search
            </label>
            <input id="shop-q" name="q" defaultValue={q.q} placeholder="Search products" className={`${box} w-full`} data-no-auto />
          </div>
          {!fixed.category && topCats.length > 0 && (
            <fieldset>
              <legend className="mb-2 text-sm font-semibold">Categories</legend>
              <ul className="flex flex-col gap-1.5 text-sm">
                {topCats.map((c) => (
                  <li key={String(c.id)}>
                    <label className="flex items-center gap-2">
                      <input type="checkbox" name="category" value={String(c.id)} defaultChecked={chosenCats.includes(Number(c.id))} />
                      {String(c.title)}
                    </label>
                    {childrenOf(c.id as ID).length > 0 && (
                      <ul className="ml-6 mt-1.5 flex flex-col gap-1.5">
                        {childrenOf(c.id as ID).map((sub) => (
                          <li key={String(sub.id)}>
                            <label className="flex items-center gap-2">
                              <input type="checkbox" name="category" value={String(sub.id)} defaultChecked={chosenCats.includes(Number(sub.id))} />
                              {String(sub.title)}
                            </label>
                          </li>
                        ))}
                      </ul>
                    )}
                  </li>
                ))}
              </ul>
            </fieldset>
          )}
          {!fixed.brand && brands.docs.length > 0 && (
            <fieldset>
              <legend className="mb-2 text-sm font-semibold">Brand</legend>
              <ul className="flex max-h-56 flex-col gap-1.5 overflow-auto text-sm">
                {(brands.docs as unknown as Doc[]).map((b) => (
                  <li key={String(b.id)}>
                    <label className="flex items-center gap-2">
                      <input type="checkbox" name="brand" value={String(b.id)} defaultChecked={(q.brand || []).map(String).includes(String(b.id))} />
                      {String(b.title)}
                    </label>
                  </li>
                ))}
              </ul>
            </fieldset>
          )}
          {(attrTypes.docs as unknown as Doc[]).map((t) => {
            const opts = attrOptions.filter((o) => String(typeof o.variantType === 'object' ? (o.variantType as Doc).id : o.variantType) === String(t.id))
            if (!opts.length) return null
            return (
              <fieldset key={String(t.id)}>
                <legend className="mb-2 text-sm font-semibold">{String(t.label || t.name)}</legend>
                <div className="flex flex-wrap gap-2 text-sm">
                  {opts.map((o) => (
                    <label key={String(o.id)} className="flex cursor-pointer items-center gap-1.5 rounded-[var(--radius)] border border-border px-2.5 py-1.5 has-[:checked]:border-[color:var(--up-primary)]">
                      <input type="checkbox" name="o" value={String(o.id)} defaultChecked={chosenOptions.has(String(o.id))} className="sr-only" />
                      {o.swatch ? <span className="inline-block h-4 w-4 rounded-full border border-border" style={{ background: String(o.swatch) }} aria-hidden /> : null}
                      {String(o.label)}
                    </label>
                  ))}
                </div>
              </fieldset>
            )
          })}
          <fieldset>
            <legend className="mb-2 text-sm font-semibold">Price ({cur.code})</legend>
            <div className="flex items-center gap-2">
              <input name="min" type="number" min={0} step="any" placeholder="Min" defaultValue={one('min')} className={`${box} w-full`} aria-label="Minimum price" data-no-auto />
              <span>–</span>
              <input name="max" type="number" min={0} step="any" placeholder="Max" defaultValue={one('max')} className={`${box} w-full`} aria-label="Maximum price" data-no-auto />
            </div>
          </fieldset>
          <div className="flex flex-col gap-2 text-sm">
            <label className="flex items-center gap-2">
              <input type="checkbox" name="stock" value="1" defaultChecked={q.inStock} /> In stock only
            </label>
            <label className="flex items-center gap-2">
              <input type="checkbox" name="sale" value="1" defaultChecked={q.onSale} /> On sale
            </label>
          </div>
          <div className="flex gap-2">
            <button type="submit" className="up-btn !py-2 text-sm">
              Apply
            </button>
            {active && (
              <Link href={basePath} className="up-btn up-btn-outline !py-2 text-sm">
                Clear
              </Link>
            )}
          </div>
        </aside>

        <section aria-label="Products">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-muted-foreground">
              {result.totalDocs} {result.totalDocs === 1 ? 'product' : 'products'}
            </p>
            <label className="flex items-center gap-2 text-sm">
              Sort by
              <select name="sort" defaultValue={sortKey} className={box}>
                {SORTS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </label>
          </div>
          {cards.length ? (
            <div className="grid grid-cols-2 gap-4 md:gap-6 xl:grid-cols-3">
              {cards.map((c) => (
                <ProductCard key={String(c.id)} product={c} options={options} />
              ))}
            </div>
          ) : (
            <div className="rounded-[var(--radius)] border border-dashed border-border p-10 text-center text-muted-foreground">
              No products match. {active && <Link href={basePath} className="up-link underline">Clear the filters</Link>}
            </div>
          )}
          {result.totalPages > 1 && (
            <nav className="mt-10 flex flex-wrap items-center justify-center gap-2" aria-label="Pages">
              {result.hasPrevPage && (
                <Link className="up-btn up-btn-outline !px-4 !py-2 text-sm" href={link({ page: String(page - 1) })} rel="prev">
                  Previous
                </Link>
              )}
              <span className="px-3 text-sm text-muted-foreground">
                Page {page} of {result.totalPages}
              </span>
              {result.hasNextPage && (
                <Link className="up-btn up-btn-outline !px-4 !py-2 text-sm" href={link({ page: String(page + 1) })} rel="next">
                  Next
                </Link>
              )}
            </nav>
          )}
        </section>
      </form>
    </div>
  )
}
