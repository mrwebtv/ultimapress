import type { Payload, Where } from 'payload'
import { planKey, planLabel, productSubscription } from './subscriptions/plans'

import { currencyInfo, toMinor, type CurrencyInfo } from './engine/money'
import { stockStatus, unitPrice } from './engine/pricing'
import { matchRates, type TaxRate } from './engine/tax'
import { getStoreSettings, storeCurrencies, type StoreSettingsData } from './settings'

type Doc = Record<string, unknown>
type ID = number | string
const idOf = (v: unknown): ID => (v && typeof v === 'object' ? (v as { id: ID }).id : (v as ID))

export type Img = { url: string; alt: string; width?: number; height?: number }

export type ViewContext = {
  currency?: string | null
  customerGroup?: { id: ID; discountPercent?: number | null } | null
  taxExempt?: boolean
}

export type Money = { amount: number; currency: string }

export type ProductCard = {
  id: ID
  slug: string
  title: string
  type: string
  image: Img | null
  hoverImage: Img | null
  price: number
  regular: number
  priceTo: number
  onSale: boolean
  priceRange: boolean
  currency: string
  stock: 'in_stock' | 'out_of_stock' | 'backorder'
  rating: number
  ratingCount: number
  externalUrl?: string | null
  externalButtonText?: string | null
  needsOptions: boolean
  shortDescription: string
}

export type VariantView = {
  id: ID
  options: string[]
  sku: string
  price: number
  regular: number
  onSale: boolean
  stock: 'in_stock' | 'out_of_stock' | 'backorder'
  inventory: number | null
  images: Img[]
  maxQty: number | null
  weight: number | null
}

export type AttributeView = { id: string; label: string; display: string; options: { id: string; label: string; swatch?: string | null }[] }

export type ProductView = ProductCard & {
  images: Img[]
  sku: string
  barcode: string
  inventory: number | null
  showStockCount: boolean
  minQty: number
  maxQty: number | null
  attributes: AttributeView[]
  variants: VariantView[]
  customOptions: { id: string; label: string; type: string; required: boolean; extraPrice: number; maxLength: number | null; choices: { label: string; extraPrice: number }[] }[]
  tierPrices: { minQty: number; type: string; value: number }[]
  grouped: ProductCard[]
  bundle: { title: string; slug: string; quantity: number }[]
  specs: { group: string; items: { label: string; value: string }[] }[]
  categories: { title: string; slug: string }[]
  brand: { title: string; slug: string } | null
  tags: { title: string; slug: string }[]
  weight: number | null
  dimensions: string
  isGiftCard: boolean
  priceSuffix: string
  /** Subscription offer (Product > Subscription), or null for one-off products. */
  subscription: {
    only: boolean
    plans: { key: string; label: string }[]
    discountPercent: number
    trialDays: number
    signUpFee: number
    length: number
  } | null
}

export const img = (m: unknown): Img | null => {
  if (!m || typeof m !== 'object') return null
  const d = m as unknown as Doc
  const sizes = d.sizes as Record<string, Doc | undefined> | undefined
  const url = String(sizes?.large?.url || sizes?.medium?.url || d.url || '')
  if (!url) return null
  return { url, alt: String(d.alt || ''), width: Number(d.width) || undefined, height: Number(d.height) || undefined }
}

const imgs = (list: unknown) => ((list as unknown[]) || []).map(img).filter(Boolean) as Img[]

/** Store-wide display rules (tax shown on prices, currency), resolved once per request. */
export async function displayRules(payload: Payload, ctx: ViewContext = {}) {
  const s = await getStoreSettings(payload)
  const currencies = storeCurrencies(s)
  const cur = currencies.find((c) => c.code === (ctx.currency || '').toUpperCase()) || currencies[0]
  const currency: CurrencyInfo = currencyInfo(cur.code)
  let rates: TaxRate[] = []
  const pricesIncludeTax = s.pricesIncludeTax !== false
  const wantIncl = (s.displayPrices || 'incl') === 'incl'
  if (s.enableTax && !ctx.taxExempt && wantIncl !== pricesIncludeTax) {
    const res = await payload.find({ collection: 'tax-rates', depth: 0, limit: 500, overrideAccess: true })
    rates = (res.docs as unknown as Doc[]).map((r) => ({
      name: String(r.name),
      rate: Number(r.rate || 0),
      country: r.country as string,
      region: r.region as string,
      taxClass: r.taxClass as string,
      priority: Number(r.priority || 1),
      compound: Boolean(r.compound),
      postcodes: String(r.postcodes || '').split(/\r?\n/).filter(Boolean),
    }))
  }
  const factorCache = new Map<string, number>()
  /** Multiplier that turns an entered price into a displayed price (tax added or taken off). */
  const factor = (taxClass?: string | null) => {
    if (!rates.length) return 1
    const key = taxClass || 'standard'
    if (!factorCache.has(key)) {
      const pct = matchRates(rates, { country: s.storeCountry || '' }, key).reduce((t, r) => t + r.rate, 0)
      factorCache.set(key, wantIncl ? 1 + pct / 100 : 1 / (1 + pct / 100))
    }
    return factorCache.get(key) as number
  }
  return { s, currency, rate: cur.rate, factor, suffix: s.enableTax ? String(s.taxSuffix || '') : '', showStockCount: Boolean(s.showStockCount) }
}

type Rules = Awaited<ReturnType<typeof displayRules>>

function priced(rules: Rules, ctx: ViewContext, product: Doc, variant: Doc | null, qty = 1) {
  const m = (v: unknown) => toMinor(typeof v === 'number' ? v : 0, rules.rate, rules.currency)
  const p = unitPrice(
    {
      price: m(product.price),
      salePrice: typeof product.salePrice === 'number' ? m(product.salePrice) : null,
      saleStart: product.saleStart as string,
      saleEnd: product.saleEnd as string,
      groupPrices: ((product.groupPrices as unknown as Doc[]) || []).map((g) => ({ group: idOf(g.group), price: m(g.price) })),
      tierPrices: ((product.tierPrices as unknown as Doc[]) || []).map((t) => ({ minQty: Number(t.minQty || 0), type: t.type as 'percent' | 'fixed', value: t.type === 'fixed' ? m(t.value) : Number(t.value || 0) })),
    },
    variant
      ? {
          price: typeof variant.price === 'number' ? m(variant.price) : null,
          salePrice: typeof variant.salePrice === 'number' ? m(variant.salePrice) : null,
          saleStart: variant.saleStart as string,
          saleEnd: variant.saleEnd as string,
        }
      : null,
    qty,
    { customerGroup: ctx.customerGroup || null },
  )
  const f = rules.factor(product.taxClass as string)
  return { unit: Math.round(p.unit * f), regular: Math.round(p.regular * f), onSale: p.onSale }
}

/** A product as a card in a list (shop, category, related products, wishlist). */
export function productCard(rules: Rules, ctx: ViewContext, p: Doc): ProductCard {
  const type = String(p.productType || 'simple')
  const base = priced(rules, ctx, p, null)
  const gallery = imgs(p.gallery)
  // Variable and grouped products: "from" the cheapest (kept on the product by its hooks).
  const f = rules.factor(p.taxClass as string)
  const from = typeof p.priceFrom === 'number' && (type === 'variable' || type === 'grouped') ? Math.round(toMinor(p.priceFrom, rules.rate, rules.currency) * f) : null
  const to = typeof p.priceTo === 'number' ? Math.round(toMinor(p.priceTo, rules.rate, rules.currency) * f) : null
  const price = from ?? base.unit
  return {
    id: p.id as ID,
    slug: String(p.slug || ''),
    title: String(p.title || ''),
    type,
    image: gallery[0] || null,
    hoverImage: gallery[1] || null,
    price,
    regular: from !== null ? price : base.regular,
    priceTo: to ?? price,
    priceRange: from !== null && to !== null && to > from,
    onSale: from === null && base.onSale,
    currency: rules.currency.code,
    // Variable and grouped products: in stock when one of their variations or products is
    // (the inStock summary); their own stock fields do not count.
    stock: p.inStock === false ? 'out_of_stock' : type === 'variable' || type === 'grouped' || type === 'external' ? 'in_stock' : stockStatus(p as never),
    rating: Number(p.ratingAverage || 0),
    ratingCount: Number(p.ratingCount || 0),
    externalUrl: type === 'external' ? String(p.externalUrl || '') : null,
    externalButtonText: type === 'external' ? String(p.externalButtonText || 'Buy now') : null,
    needsOptions: type === 'variable' || type === 'grouped' || ((p.customOptions as unknown as Doc[]) || []).some((o) => o.required),
    shortDescription: String(p.shortDescription || ''),
  }
}

const sortBy = <T extends Doc>(list: T[]) => [...list].sort((a, b) => Number(a.order || 0) - Number(b.order || 0))

/** Everything a product page (or quick view) needs, with prices in the visitor's currency. */
export async function productView(payload: Payload, product: Doc, ctx: ViewContext = {}): Promise<ProductView> {
  const rules = await displayRules(payload, ctx)
  const card = productCard(rules, ctx, product)
  const type = card.type

  let attributes: AttributeView[] = []
  let variants: VariantView[] = []
  if (type === 'variable') {
    const [vres, types] = await Promise.all([
      payload.find({ collection: 'variants', where: { and: [{ product: { equals: product.id } }, { _status: { equals: 'published' } }] }, depth: 1, limit: 1000, overrideAccess: true }),
      payload.find({ collection: 'variantTypes', where: { id: { in: ((product.variantTypes as unknown[]) || []).map(idOf) } }, depth: 0, limit: 50, overrideAccess: true }),
    ])
    const vdocs = (vres.docs as unknown as Doc[]).filter((v) => v.enabled !== false)
    const used = new Set(vdocs.flatMap((v) => ((v.options as unknown[]) || []).map((o) => String(idOf(o)))))
    const optionDocs = used.size
      ? ((await payload.find({ collection: 'variantOptions', where: { id: { in: [...used] } }, depth: 0, limit: 2000, overrideAccess: true })).docs as unknown as Doc[])
      : []
    attributes = sortBy(types.docs as unknown as Doc[]).map((t) => ({
      id: String(t.id),
      label: String(t.label || t.name || ''),
      display: String(t.display || 'buttons'),
      options: sortBy(optionDocs.filter((o) => String(idOf(o.variantType)) === String(t.id))).map((o) => ({ id: String(o.id), label: String(o.label || ''), swatch: (o.swatch as string) || null })),
    }))
    variants = vdocs.map((v) => {
      const pr = priced(rules, ctx, product, v)
      // Each variation has its own stock setting (like WooCommerce): when it does not track
      // stock it is always in stock, whatever the product's own stock says. The basket and
      // checkout use the same rule (src/store/quote.ts).
      const stockSource = v
      return {
        id: v.id as ID,
        options: ((v.options as unknown[]) || []).map((o) => String(idOf(o))),
        sku: String(v.sku || product.sku || ''),
        price: pr.unit,
        regular: pr.regular,
        onSale: pr.onSale,
        stock: stockStatus(stockSource as never),
        inventory: stockSource.manageStock ? Number(stockSource.inventory || 0) : null,
        images: imgs(v.images),
        maxQty: (product.maxQty as number) || null,
        weight: typeof v.weight === 'number' ? v.weight : (product.weight as number) ?? null,
      }
    })
  }

  let grouped: ProductCard[] = []
  if (type === 'grouped') {
    const ids = ((product.groupedProducts as unknown[]) || []).map(idOf)
    if (ids.length) {
      const res = await payload.find({ collection: 'products', where: { and: [{ id: { in: ids } }, { _status: { equals: 'published' } }] }, depth: 1, limit: 100, overrideAccess: true })
      grouped = (res.docs as unknown as Doc[]).map((d) => productCard(rules, ctx, d))
    }
  }

  // Specifications grouped like "Display", "Battery".
  const specs: ProductView['specs'] = []
  for (const s of (product.specs as unknown as Doc[]) || []) {
    const attr = s.attribute as unknown as Doc | undefined
    if (!attr || typeof attr !== 'object') continue
    const group = attr.group && typeof attr.group === 'object' ? String((attr.group as unknown as Doc).title || '') : ''
    let g = specs.find((x) => x.group === group)
    if (!g) specs.push((g = { group, items: [] }))
    g.items.push({ label: String(attr.title || ''), value: String(s.value || '') })
  }

  const m = (v: unknown) => toMinor(typeof v === 'number' ? v : 0, rules.rate, rules.currency)
  const dims = [product.length, product.width, product.height].filter((x) => typeof x === 'number' && x > 0)
  const rel = (v: unknown) => ((v as unknown[]) || []).filter((x) => x && typeof x === 'object').map((x) => ({ title: String((x as unknown as Doc).title || ''), slug: String((x as unknown as Doc).slug || '') }))

  return {
    ...card,
    images: imgs(product.gallery),
    sku: String(product.sku || ''),
    barcode: String(product.barcode || ''),
    inventory: product.manageStock ? Number(product.inventory || 0) : null,
    showStockCount: rules.showStockCount,
    minQty: Number(product.minQty || 1),
    maxQty: (product.maxQty as number) || null,
    attributes,
    variants,
    customOptions: ((product.customOptions as unknown as Doc[]) || []).map((o) => ({
      id: String(o.id),
      label: String(o.label || ''),
      type: String(o.type || 'text'),
      required: Boolean(o.required),
      extraPrice: m(o.extraPrice),
      maxLength: (o.maxLength as number) || null,
      choices: ((o.choices as unknown as Doc[]) || []).map((c) => ({ label: String(c.label || ''), extraPrice: m(c.extraPrice ?? o.extraPrice) })),
    })),
    tierPrices: ((product.tierPrices as unknown as Doc[]) || []).map((t) => ({ minQty: Number(t.minQty || 0), type: String(t.type), value: t.type === 'fixed' ? m(t.value) : Number(t.value || 0) })),
    subscription: (() => {
      const sub = productSubscription(product, m)
      if (sub.mode === 'none') return null
      return {
        only: sub.mode === 'only',
        plans: sub.plans.map((p) => ({ key: planKey(p), label: planLabel(p) })),
        discountPercent: sub.discountPercent,
        trialDays: sub.trialDays,
        signUpFee: sub.signUpFee,
        length: sub.length,
      }
    })(),
    grouped,
    bundle: ((product.bundleItems as unknown as Doc[]) || []).map((b) => ({ title: String((b.product as unknown as Doc)?.title || ''), slug: String((b.product as unknown as Doc)?.slug || ''), quantity: Number(b.quantity || 1) })),
    specs,
    categories: rel(product.categories),
    brand: product.brand && typeof product.brand === 'object' ? { title: String((product.brand as unknown as Doc).title || ''), slug: String((product.brand as unknown as Doc).slug || '') } : null,
    tags: rel(product.tags),
    weight: (product.weight as number) ?? null,
    dimensions: dims.length === 3 ? dims.join(' × ') : '',
    isGiftCard: Boolean(product.isGiftCard),
    priceSuffix: rules.suffix,
  }
}

export type ShopQuery = {
  q?: string
  category?: ID[]
  brand?: ID[]
  tag?: ID
  options?: ID[][]
  min?: number
  max?: number
  inStock?: boolean
  onSale?: boolean
  featured?: boolean
  sort?: string
  page?: number
  limit?: number
}

export const SORTS: { value: string; label: string; sort: string }[] = [
  { value: 'default', label: 'Featured', sort: '-featured,-publishedAt' },
  { value: 'newest', label: 'Newest', sort: '-publishedAt' },
  { value: 'price', label: 'Price: low to high', sort: 'priceFrom' },
  { value: 'price-desc', label: 'Price: high to low', sort: '-priceFrom' },
  { value: 'popular', label: 'Best selling', sort: '-totalSales' },
  { value: 'rating', label: 'Top rated', sort: '-ratingAverage' },
  { value: 'name', label: 'Name A–Z', sort: 'title' },
]

/**
 * The shop query. Uses only indexed summary fields kept on each product (priceFrom,
 * inStock, filterOptions, searchText), so it stays quick with tens of thousands of products.
 */
export function shopWhere(q: ShopQuery, s: StoreSettingsData): Where {
  const and: Where[] = [{ _status: { equals: 'published' } }]
  const text = (q.q || '').trim().toLowerCase().slice(0, 100)
  if (text) {
    for (const word of text.split(/\s+/).filter(Boolean).slice(0, 6)) and.push({ searchText: { contains: word } })
  }
  if (q.category?.length) and.push({ categories: { in: q.category } })
  if (q.brand?.length) and.push({ brand: { in: q.brand } })
  if (q.tag) and.push({ tags: { in: [q.tag] } })
  // Within one attribute any value matches (Red or Blue); different attributes all apply (Red and M).
  for (const group of q.options || []) if (group.length) and.push({ filterOptions: { in: group } })
  if (typeof q.min === 'number' && q.min > 0) and.push({ priceTo: { greater_than_equal: q.min } })
  if (typeof q.max === 'number' && q.max > 0) and.push({ priceFrom: { less_than_equal: q.max } })
  if (q.inStock || s.hideOutOfStock) and.push({ inStock: { equals: true } })
  if (q.featured) and.push({ featured: { equals: true } })
  if (q.onSale) {
    const now = new Date().toISOString()
    and.push({ salePrice: { exists: true } })
    and.push({ or: [{ saleEnd: { exists: false } }, { saleEnd: { greater_than: now } }] })
  }
  return { and }
}
