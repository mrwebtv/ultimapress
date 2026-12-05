import { applyCoupons, type Coupon, type CouponLine } from './coupons'
import { calcTax, matchRates, mergeTaxLines, type TaxLine, type TaxLocation, type TaxRate } from './tax'

/** A basket line with its price already worked out (cents in the order currency). */
export type TotalsLine = CouponLine & {
  unitPrice: number
  taxClass?: string | null
  /** Needs shipping (not digital, not a gift card sent by email) */
  shippable: boolean
}

export type TotalsInput = {
  lines: TotalsLine[]
  coupons: Coupon[]
  taxRates: TaxRate[]
  taxLocation: TaxLocation
  pricesIncludeTax: boolean
  /** Tax is not charged (tax switched off, or an exempt customer group) */
  taxExempt?: boolean
  /**
   * The chosen delivery: its cost as entered, whether it is taxed, and whether that cost
   * already includes tax (null or missing = the same as product prices).
   */
  shipping?: { cost: number; taxable: boolean; includesTax?: boolean | null } | null
  /** Gift card balance that may be used, in cents */
  giftCardAvailable?: number
  /** Value of the reward points the customer chose to spend, in cents */
  pointsValue?: number
  /** Extra fees without tax, e.g. a cash on delivery fee */
  fees?: number
}

export type Totals = {
  subtotal: number
  discount: number
  discountPerLine: Record<string, number>
  discountPerCoupon: Record<string, number>
  freeShipping: boolean
  /**
   * The delivery line, shown the same way as product prices: including its tax when prices
   * include tax (the tax lines then say "included"), without its tax otherwise (its tax is
   * then in the tax lines added on top). Either way the lines add up to the total.
   */
  shipping: number
  /** Tax on delivery (also counted in taxLines and tax) */
  shippingTax: number
  /** What delivery costs the customer, tax included */
  shippingCharged: number
  itemsTax: number
  tax: number
  taxLines: TaxLine[]
  /** subtotal - discount + shipping + fees + taxes not already in the prices */
  totalBeforePayments: number
  giftCard: number
  points: number
  fees: number
  /** What is left to pay with Stripe, PayPal, bank transfer or cash */
  total: number
  /** Line tax, for showing prices with or without tax */
  taxPerLine: Record<string, number>
}

export function computeTotals(input: TotalsInput): Totals {
  const { lines, pricesIncludeTax } = input
  const subtotal = lines.reduce((s, l) => s + l.total, 0)
  const coupons = applyCoupons(input.coupons, lines)

  const allTax: TaxLine[] = []
  const taxPerLine: Record<string, number> = {}
  let itemsTax = 0
  for (const l of lines) {
    const base = l.total - (coupons.perLine[l.key] || 0)
    if (input.taxExempt) {
      taxPerLine[l.key] = 0
      continue
    }
    const rates = matchRates(input.taxRates, input.taxLocation, l.taxClass || 'standard')
    const { tax, lines: tl } = calcTax(base, rates, pricesIncludeTax)
    taxPerLine[l.key] = tax
    itemsTax += tax
    allTax.push(...tl)
  }

  const delivery = deliveryCharge(input.shipping, {
    taxRates: input.taxRates,
    taxLocation: input.taxLocation,
    pricesIncludeTax,
    taxExempt: input.taxExempt,
  })
  const shippingTax = delivery.tax
  allTax.push(...delivery.taxLines)

  // Taxes that are not already inside the lines shown are added on top.
  const taxOnTop = pricesIncludeTax ? 0 : itemsTax + shippingTax
  const fees = Math.max(0, input.fees || 0)
  const totalBeforePayments = Math.max(0, subtotal - coupons.total + taxOnTop + delivery.shown + fees)

  const giftCard = Math.max(0, Math.min(input.giftCardAvailable || 0, totalBeforePayments))
  const points = Math.max(0, Math.min(input.pointsValue || 0, totalBeforePayments - giftCard))

  return {
    subtotal,
    discount: coupons.total,
    discountPerLine: coupons.perLine,
    discountPerCoupon: coupons.perCoupon,
    freeShipping: coupons.freeShipping,
    shipping: delivery.shown,
    shippingTax,
    shippingCharged: delivery.charged,
    itemsTax,
    tax: itemsTax + shippingTax,
    taxLines: mergeTaxLines(allTax),
    totalBeforePayments,
    giftCard,
    points,
    fees,
    total: totalBeforePayments - giftCard - points,
    taxPerLine,
  }
}

/**
 * Delivery and its tax. A method's price may include tax or not (missing = the same as
 * product prices); it may also not be taxed at all, or the customer may pay no tax.
 * Returns what delivery costs with tax (charged), its tax, and what the delivery line
 * shows: with tax when product prices include tax, without it otherwise.
 */
export function deliveryCharge(
  shipping: TotalsInput['shipping'],
  ctx: { taxRates: TaxRate[]; taxLocation: TaxLocation; pricesIncludeTax: boolean; taxExempt?: boolean },
): { charged: number; tax: number; shown: number; taxLines: TaxLine[] } {
  const cost = shipping ? Math.max(0, shipping.cost) : 0
  if (!shipping || cost <= 0 || !shipping.taxable || ctx.taxExempt) {
    return { charged: cost, tax: 0, shown: cost, taxLines: [] }
  }
  const includesTax = typeof shipping.includesTax === 'boolean' ? shipping.includesTax : ctx.pricesIncludeTax
  const rates = matchRates(ctx.taxRates, ctx.taxLocation, 'standard', true)
  const { tax, lines } = calcTax(cost, rates, includesTax)
  const charged = includesTax ? cost : cost + tax
  return { charged, tax, shown: ctx.pricesIncludeTax ? charged : charged - tax, taxLines: lines }
}
