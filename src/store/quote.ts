import type { Payload, PayloadRequest } from 'payload'

import { couponError, type Coupon, type CouponLine } from './engine/coupons'
import { currencyInfo, toMinor, type CurrencyInfo } from './engine/money'
import { linePlan, planKey, planLabel, productSubscription, subscriptionUnitPrice } from './subscriptions/plans'
import { checkQuantity, resolveOptions, unitPrice, type ChosenOption, type CustomOption, type ResolvedOption } from './engine/pricing'
import { shippingRates, type ShippingRate, type ShippingZone } from './engine/shipping'
import { computeTotals, deliveryCharge, type Totals, type TotalsLine } from './engine/totals'
import type { TaxLocation, TaxRate } from './engine/tax'
import { linesToList } from './fields'
import { getStoreSettings, storeCurrencies, type StoreSettingsData } from './settings'

type Doc = Record<string, unknown>
type ID = number | string

export type QuoteItem = {
  id: string
  product: ID
  variant?: ID | null
  quantity: number
  options?: ChosenOption[] | null
  /** Subscription schedule chosen for this line ("1:month"), when the product offers one. */
  plan?: string | null
}

export type QuoteInput = {
  items: QuoteItem[]
  currency?: string | null
  customer?: Doc | null
  email?: string | null
  shippingAddress?: TaxLocation | null
  billingAddress?: TaxLocation | null
  shippingRateId?: string | null
  couponCodes?: string[]
  giftCardCodes?: string[]
  pointsToUse?: number
  paymentMethod?: string | null
  /** A subscription renewal: no trial, no sign-up fee. */
  renewal?: boolean
  req?: PayloadRequest
}

export type QuoteLine = {
  id: string
  productId: ID
  variantId: ID | null
  slug: string
  title: string
  variantTitle: string | null
  image: string | null
  sku: string | null
  quantity: number
  unitPrice: number
  regularPrice: number
  onSale: boolean
  total: number
  discount: number
  tax: number
  options: ResolvedOption[]
  taxClass: string
  shippable: boolean
  weight: number
  productType: string
  isGiftCard: boolean
  categoryIds: ID[]
  error: string | null
  backorder: boolean
  /** Subscription lines: the schedule ("1:month") and what each later payment costs per item. */
  plan: string | null
  planLabel: string | null
  renewalUnitPrice: number | null
  trialDays: number
  /** Subscribe & Save: the schedules the product offers and the subscriber price, for the basket. */
  subscribeOptions: { plans: { key: string; label: string }[]; discountPercent: number; only: boolean } | null
}

export type Quote = {
  currency: CurrencyInfo
  rate: number
  lines: QuoteLine[]
  errors: string[]
  couponMessages: { code: string; error: string | null }[]
  coupons: { code: string; id: ID; amount: number }[]
  giftCards: { code: string; id: ID; amount: number }[]
  giftCardMessages: { code: string; error: string | null }[]
  shippingRequired: boolean
  shippingRates: ShippingRate[]
  shipping: ShippingRate | null
  totals: Totals
  pricesIncludeTax: boolean
  displayPrices: 'incl' | 'excl'
  minimumOrder: number
  pointsAvailable: number
  pointsUsed: number
  pointsEarned: number
  taxLocation: TaxLocation
}

const idOf = (v: unknown): ID => (v && typeof v === 'object' ? (v as { id: ID }).id : (v as ID))

const mediaUrl = (m: unknown): string | null => {
  if (!m || typeof m !== 'object') return null
  const doc = m as { url?: string | null; sizes?: Record<string, { url?: string | null }> }
  return doc.sizes?.thumbnail?.url || doc.sizes?.small?.url || doc.url || null
}

/** Cached catalogue tables that rarely change (tax rates, shipping zones). */
async function loadRules(payload: Payload, req?: PayloadRequest) {
  const [rates, zones] = await Promise.all([
    payload.find({ collection: 'tax-rates', pagination: false, depth: 0, overrideAccess: true, req }),
    payload.find({ collection: 'shipping-zones', pagination: false, depth: 0, overrideAccess: true, req }),
  ])
  const taxRates: TaxRate[] = (rates.docs as unknown as Doc[]).map((r) => ({
    id: r.id as ID,
    name: String(r.name || 'Tax'),
    country: (r.country as string) || null,
    region: (r.region as string) || null,
    postcodes: linesToList(r.postcodes as string),
    rate: Number(r.rate || 0),
    taxClass: (r.taxClass as string) || 'standard',
    priority: (r.priority as number) ?? 1,
    compound: Boolean(r.compound),
    shipping: r.shipping !== false,
  }))
  return { taxRates, zones: zones.docs as unknown as Doc[] }
}

function zonesInCurrency(zones: Doc[], rate: number, cur: CurrencyInfo): ShippingZone[] {
  const m = (v: unknown) => (typeof v === 'number' ? toMinor(v, rate, cur) : null)
  return zones.map((z) => ({
    id: z.id as ID,
    name: String(z.name),
    countries: (z.countries as string[]) || [],
    regions: linesToList(z.regions as string),
    postcodes: linesToList(z.postcodes as string),
    order: (z.order as number) || 0,
    methods: ((z.methods as unknown as Doc[]) || []).map((mm) => ({
      id: String(mm.id),
      type: mm.type as ShippingZone['methods'] extends (infer U)[] | null | undefined ? (U extends { type: infer T } ? T : never) : never,
      title: String(mm.title || ''),
      enabled: mm.enabled !== false,
      cost: m(mm.cost),
      minAmount: m(mm.minAmount),
      requiresCoupon: Boolean(mm.requiresCoupon),
      perItemCost: m(mm.perItemCost),
      weightRates: ((mm.weightRates as unknown as Doc[]) || []).map((w) => ({ upTo: Number(w.upTo || 0), cost: m(w.cost) || 0 })),
      pickupAddress: (mm.pickupAddress as string) || null,
      taxable: mm.taxable !== false,
      priceIncludesTax: typeof mm.priceIncludesTax === 'boolean' ? mm.priceIncludesTax : null,
    })),
  }))
}

function couponInCurrency(c: Doc, rate: number, cur: CurrencyInfo): Coupon {
  const isFixed = c.type === 'fixed_cart' || c.type === 'fixed_product'
  return {
    id: c.id as ID,
    code: String(c.code),
    type: c.type as Coupon['type'],
    amount: isFixed ? toMinor(c.amount as number, rate, cur) : (c.amount as number) || 0,
    freeShipping: Boolean(c.freeShipping),
    enabled: c.enabled !== false,
    minSpend: typeof c.minSpend === 'number' ? toMinor(c.minSpend, rate, cur) : null,
    maxSpend: typeof c.maxSpend === 'number' ? toMinor(c.maxSpend, rate, cur) : null,
    products: ((c.products as unknown[]) || []).map(idOf),
    excludeProducts: ((c.excludeProducts as unknown[]) || []).map(idOf),
    categories: ((c.categories as unknown[]) || []).map(idOf),
    excludeCategories: ((c.excludeCategories as unknown[]) || []).map(idOf),
    excludeSaleItems: Boolean(c.excludeSaleItems),
    startsAt: (c.startsAt as string) || null,
    expiresAt: (c.expiresAt as string) || null,
    usageLimit: (c.usageLimit as number) || null,
    usageCount: (c.usageCount as number) || 0,
    usageLimitPerCustomer: (c.usageLimitPerCustomer as number) || null,
    allowedEmails: linesToList(c.allowedEmails as string),
    individualUse: Boolean(c.individualUse),
  }
}

export function taxLocationFor(s: StoreSettingsData, shipping?: TaxLocation | null, billing?: TaxLocation | null): TaxLocation {
  if (s.taxBasedOn === 'store') return { country: s.storeCountry || 'IE' }
  if (s.taxBasedOn === 'billing' && billing?.country) return billing
  if (shipping?.country) return shipping
  if (billing?.country) return billing
  return { country: s.storeCountry || 'IE' }
}

/**
 * Prices a basket: every line checked against the catalogue, stock and options, then
 * coupons, shipping, tax, gift cards and reward points. Prices always come from the
 * database, never from the browser.
 */
export async function buildQuote(payload: Payload, input: QuoteInput): Promise<Quote> {
  const req = input.req
  const settings = await getStoreSettings(payload)
  const currencies = storeCurrencies(settings)
  const cur = currencies.find((c) => c.code === (input.currency || '').toUpperCase()) || currencies[0]
  const currency = currencyInfo(cur.code)
  const rate = cur.rate
  const m = (v: unknown) => toMinor(typeof v === 'number' ? v : 0, rate, currency)
  const errors: string[] = []

  // Customer group: own prices, a discount, no tax, own minimum order.
  let group: Doc | null = null
  const groupId = input.customer?.group ? idOf(input.customer.group) : null
  if (groupId) {
    group = (await payload.findByID({ collection: 'customer-groups', id: groupId, depth: 0, overrideAccess: true, req }).catch(() => null)) as unknown as Doc | null
  }

  const items = (input.items || []).slice(0, 200)
  const productIds = [...new Set(items.map((i) => i.product))]
  const variantIds = [...new Set(items.map((i) => i.variant).filter((v): v is ID => v !== null && v !== undefined))]
  const [products, variants] = await Promise.all([
    productIds.length
      ? payload.find({ collection: 'products', where: { id: { in: productIds } }, depth: 1, pagination: false, overrideAccess: true, req })
      : { docs: [] },
    variantIds.length
      ? payload.find({ collection: 'variants', where: { id: { in: variantIds } }, depth: 1, pagination: false, overrideAccess: true, req })
      : { docs: [] },
  ])
  const productById = new Map((products.docs as unknown as Doc[]).map((p) => [String(p.id), p]))
  const variantById = new Map((variants.docs as unknown as Doc[]).map((v) => [String(v.id), v]))

  const lines: QuoteLine[] = []
  for (const item of items) {
    const product = productById.get(String(item.product))
    if (!product || product._status !== 'published') {
      errors.push('An item in your basket is no longer available and was left out.')
      continue
    }
    const type = String(product.productType || 'simple')
    if (type === 'grouped' || type === 'external') continue
    let variant: Doc | null = null
    if (type === 'variable') {
      variant = item.variant ? variantById.get(String(item.variant)) || null : null
      if (!variant || idOf(variant.product) !== product.id || variant.enabled === false || variant._status === 'draft') {
        errors.push(`Please choose the options for ${product.title}.`)
        continue
      }
    }
    const quantity = Math.max(1, Math.min(9999, Math.floor(Number(item.quantity) || 1)))

    const priced = unitPrice(
      {
        price: m(product.price),
        salePrice: typeof product.salePrice === 'number' ? m(product.salePrice) : null,
        saleStart: product.saleStart as string,
        saleEnd: product.saleEnd as string,
        groupPrices: ((product.groupPrices as unknown as Doc[]) || []).map((g) => ({ group: idOf(g.group), price: m(g.price) })),
        tierPrices: ((product.tierPrices as unknown as Doc[]) || []).map((t) => ({
          minQty: Number(t.minQty || 0),
          type: t.type as 'percent' | 'fixed',
          value: t.type === 'fixed' ? m(t.value) : Number(t.value || 0),
        })),
      },
      variant
        ? {
            price: typeof variant.price === 'number' ? m(variant.price) : null,
            salePrice: typeof variant.salePrice === 'number' ? m(variant.salePrice) : null,
            saleStart: variant.saleStart as string,
            saleEnd: variant.saleEnd as string,
          }
        : null,
      quantity,
      { customerGroup: group ? { id: group.id as ID, discountPercent: group.discountPercent as number } : null },
    )

    const defs: CustomOption[] = ((product.customOptions as unknown as Doc[]) || []).map((o) => ({
      id: String(o.id),
      label: String(o.label || ''),
      type: o.type as CustomOption['type'],
      required: Boolean(o.required),
      extraPrice: m(o.extraPrice),
      maxLength: (o.maxLength as number) || null,
      choices: ((o.choices as unknown as Doc[]) || []).map((c) => ({ label: String(c.label), extraPrice: typeof c.extraPrice === 'number' ? m(c.extraPrice) : null })),
    }))
    const opts = resolveOptions(defs, item.options)

    const stockSource = variant || product
    let error = opts.error || null
    const qtyError = checkQuantity(
      {
        manageStock: Boolean(stockSource.manageStock),
        inventory: Number(stockSource.inventory || 0),
        backorders: (stockSource.backorders as 'no') || 'no',
        minQty: product.minQty as number,
        maxQty: product.maxQty as number,
      },
      quantity,
      String(product.title),
    )
    error ||= qtyError
    // Bundles: every product inside needs enough stock too.
    if (!error && type === 'bundle') {
      for (const b of (product.bundleItems as unknown as Doc[]) || []) {
        const bp = b.product && typeof b.product === 'object' ? (b.product as unknown as Doc) : null
        const bv = b.variant && typeof b.variant === 'object' ? (b.variant as unknown as Doc) : null
        const src = bv || bp
        if (!src) continue
        const e = checkQuantity(
          { manageStock: Boolean(src.manageStock), inventory: Number(src.inventory || 0), backorders: (src.backorders as 'no') || 'no' },
          quantity * Number(b.quantity || 1),
          String(bp?.title || 'an item in this bundle'),
        )
        if (e) {
          error = e
          break
        }
      }
    }
    const backorder =
      Boolean(stockSource.manageStock) && Number(stockSource.inventory || 0) < quantity && stockSource.backorders === 'notify'

    let unit = priced.unit + opts.extra
    const sub = productSubscription(product, m)
    const plan = linePlan(sub, item.plan)
    let renewalUnitPrice: number | null = null
    if (plan) {
      const p = subscriptionUnitPrice(unit, sub)
      renewalUnitPrice = p.renewal
      unit = input.renewal ? p.renewal : p.first
    }
    const gallery = (variant?.images as unknown[])?.length ? (variant?.images as unknown[]) : ((product.gallery as unknown[]) || [])
    lines.push({
      id: item.id,
      productId: product.id as ID,
      variantId: (variant?.id as ID) ?? null,
      slug: String(product.slug || ''),
      title: String(product.title || ''),
      variantTitle: variant ? String(variant.title || '') : null,
      image: mediaUrl(gallery[0]),
      sku: ((variant?.sku as string) || (product.sku as string) || null) ?? null,
      quantity,
      unitPrice: unit,
      regularPrice: priced.regular + opts.extra,
      onSale: priced.onSale,
      total: unit * quantity,
      discount: 0,
      tax: 0,
      options: opts.options,
      taxClass: String(product.taxClass || 'standard'),
      shippable: type !== 'digital' && !product.isGiftCard,
      weight: Number((variant?.weight as number) ?? (product.weight as number) ?? 0) * quantity,
      productType: type,
      isGiftCard: Boolean(product.isGiftCard),
      categoryIds: ((product.categories as unknown[]) || []).map(idOf),
      error,
      backorder,
      plan: plan ? planKey(plan) : null,
      planLabel: plan ? planLabel(plan) : null,
      renewalUnitPrice,
      trialDays: plan && !input.renewal ? sub.trialDays : 0,
      subscribeOptions:
        sub.mode === 'none'
          ? null
          : { plans: sub.plans.map((x) => ({ key: planKey(x), label: planLabel(x) })), discountPercent: sub.discountPercent, only: sub.mode === 'only' },
    })
  }
  for (const l of lines) if (l.error) errors.push(l.error)

  // Coupons
  const couponLines: CouponLine[] = lines.map((l) => ({
    key: l.id,
    productId: l.productId,
    categoryIds: l.categoryIds,
    total: l.total,
    quantity: l.quantity,
    onSale: l.onSale,
  }))
  const subtotal = lines.reduce((s, l) => s + l.total, 0)
  const codes = [...new Set((input.couponCodes || []).map((c) => c.trim().toUpperCase()).filter(Boolean))].slice(0, 5)
  const couponMessages: Quote['couponMessages'] = []
  const applied: Coupon[] = []
  if (codes.length) {
    const found = await payload.find({ collection: 'coupons', where: { code: { in: codes } }, depth: 0, pagination: false, overrideAccess: true, req })
    for (const code of codes) {
      const doc = (found.docs as unknown as Doc[]).find((d) => d.code === code)
      if (!doc) {
        couponMessages.push({ code, error: 'This coupon does not exist.' })
        continue
      }
      const coupon = couponInCurrency(doc, rate, currency)
      let usedByCustomer = 0
      if (coupon.usageLimitPerCustomer && (input.customer?.id || input.email)) {
        const r = await payload.count({
          collection: 'orders',
          where: {
            and: [
              { 'coupons.code': { equals: code } },
              { status: { not_in: ['cancelled', 'failed'] } },
              input.customer?.id ? { customer: { equals: input.customer.id } } : { customerEmail: { equals: input.email } },
            ],
          },
          overrideAccess: true,
          req,
        })
        usedByCustomer = r.totalDocs
      }
      const error = couponError(coupon, { subtotal, lines: couponLines, email: input.email, usedByCustomer, others: applied })
      couponMessages.push({ code, error })
      if (!error) applied.push(coupon)
    }
  }

  // Shipping
  const { taxRates, zones } = await loadRules(payload, req)
  const shippingRequired = lines.some((l) => l.shippable)
  const discountPreview = computeTotals({
    lines: lines.map((l) => ({ ...couponLines.find((c) => c.key === l.id)!, unitPrice: l.unitPrice, shippable: l.shippable })),
    coupons: applied,
    taxRates: [],
    taxLocation: {},
    pricesIncludeTax: true,
  })
  let rates: ShippingRate[] = []
  let shipping: ShippingRate | null = null
  if (shippingRequired && input.shippingAddress?.country) {
    rates = shippingRates(zonesInCurrency(zones, rate, currency), input.shippingAddress, {
      amount: discountPreview.subtotal - discountPreview.discount,
      weight: lines.filter((l) => l.shippable).reduce((s, l) => s + l.weight, 0),
      itemCount: lines.filter((l) => l.shippable).reduce((s, l) => s + l.quantity, 0),
      freeShippingCoupon: discountPreview.freeShipping,
    })
    shipping = rates.find((r) => r.id === input.shippingRateId) || rates[0] || null
    if (!rates.length) errors.push('We do not deliver to this address yet.')
  }
  const sellTo = settings.sellToCountries || []
  const destination = input.shippingAddress?.country || input.billingAddress?.country
  if (sellTo.length && destination && !sellTo.includes(destination)) errors.push('Sorry, we do not sell to this country.')

  // Gift cards
  const giftCardMessages: Quote['giftCardMessages'] = []
  const giftCards: { code: string; id: ID; amount: number }[] = []
  let giftAvailable = 0
  const giftCodes = [...new Set((input.giftCardCodes || []).map((c) => c.trim().toUpperCase()).filter(Boolean))].slice(0, 3)
  if (giftCodes.length) {
    const found = await payload.find({ collection: 'gift-cards', where: { code: { in: giftCodes } }, depth: 0, pagination: false, overrideAccess: true, req })
    for (const code of giftCodes) {
      const card = (found.docs as unknown as Doc[]).find((d) => d.code === code)
      let error: string | null = null
      if (!card || card.enabled === false) error = 'This gift card does not exist.'
      else if (card.expiresAt && new Date(card.expiresAt as string).getTime() < Date.now()) error = 'This gift card has expired.'
      else if (!((card.balance as number) > 0)) error = 'This gift card has no balance left.'
      giftCardMessages.push({ code, error })
      if (!error && card) {
        const available = m(card.balance)
        giftAvailable += available
        giftCards.push({ code, id: card.id as ID, amount: available })
      }
    }
  }

  // Reward points
  const pointsAvailable = settings.rewardsEnabled ? Number(input.customer?.rewardPoints || 0) : 0
  let pointsWanted = Math.max(0, Math.floor(input.pointsToUse || 0))
  if (pointsWanted > pointsAvailable) pointsWanted = pointsAvailable
  if (pointsWanted && pointsWanted < (settings.minPointsToRedeem || 0)) pointsWanted = 0
  const pointValue = m(settings.pointValue ?? 0.01)

  const taxLocation = taxLocationFor(settings, input.shippingAddress, input.billingAddress)
  const taxExempt = settings.enableTax === false || Boolean(group?.taxExempt)
  const fees = input.paymentMethod === 'cod' && settings.codEnabled ? m(settings.codFee) : 0
  const totalsLines: TotalsLine[] = lines.map((l) => ({
    key: l.id,
    productId: l.productId,
    categoryIds: l.categoryIds,
    total: l.total,
    quantity: l.quantity,
    onSale: l.onSale,
    unitPrice: l.unitPrice,
    taxClass: l.taxClass,
    shippable: l.shippable,
  }))
  const totals = computeTotals({
    lines: totalsLines,
    coupons: applied,
    taxRates,
    taxLocation,
    pricesIncludeTax: settings.pricesIncludeTax !== false,
    taxExempt,
    shipping: shipping ? { cost: shipping.cost, taxable: shipping.taxable, includesTax: shipping.includesTax } : null,
    giftCardAvailable: giftAvailable,
    pointsValue: pointsWanted * pointValue,
    fees,
  })
  // What each delivery choice shows at checkout: the same as its line in the totals.
  for (const r of rates) {
    r.displayCost = deliveryCharge(r, { taxRates, taxLocation, pricesIncludeTax: settings.pricesIncludeTax !== false, taxExempt }).shown
  }

  // Points actually used (the value may be capped by the total).
  const pointsUsed = pointValue > 0 ? Math.min(pointsWanted, Math.ceil(totals.points / pointValue)) : 0

  // Spread what was taken from each gift card.
  let giftLeft = totals.giftCard
  for (const g of giftCards) {
    const take = Math.min(g.amount, giftLeft)
    g.amount = take
    giftLeft -= take
  }

  for (const l of lines) {
    l.discount = totals.discountPerLine[l.id] || 0
    l.tax = totals.taxPerLine[l.id] || 0
  }

  const minimumOrder = Math.max(m(settings.minimumOrder), m(group?.minimumOrder))
  if (lines.length && minimumOrder && totals.subtotal - totals.discount < minimumOrder) {
    errors.push('Your basket has not reached the minimum order amount yet.')
  }

  const pointsEarned =
    settings.rewardsEnabled && settings.pointsPerUnit
      ? Math.floor(((totals.subtotal - totals.discount) / 10 ** currency.decimals / rate) * settings.pointsPerUnit)
      : 0

  return {
    currency,
    rate,
    lines,
    errors: [...new Set(errors)],
    couponMessages,
    coupons: applied.map((c) => ({ code: c.code, id: c.id as ID, amount: totals.discountPerCoupon[c.code] || 0 })),
    giftCards: giftCards.filter((g) => g.amount > 0),
    giftCardMessages,
    shippingRequired,
    shippingRates: rates,
    shipping,
    totals,
    pricesIncludeTax: settings.pricesIncludeTax !== false,
    displayPrices: settings.displayPrices || 'incl',
    minimumOrder,
    pointsAvailable,
    pointsUsed,
    pointsEarned,
    taxLocation,
  }
}
