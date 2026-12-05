import type { ID } from './pricing'

/** Coupons: percentage, fixed (cart or per product) or free shipping. Amounts in cents. */

export type Coupon = {
  id?: ID
  code: string
  type: 'percent' | 'fixed_cart' | 'fixed_product' | 'free_shipping'
  /** percent: 0-100. fixed: cents in the order currency. */
  amount?: number | null
  /** Also gives free shipping (for the free-shipping method that needs a coupon) */
  freeShipping?: boolean | null
  enabled?: boolean | null
  minSpend?: number | null
  maxSpend?: number | null
  products?: ID[] | null
  excludeProducts?: ID[] | null
  categories?: ID[] | null
  excludeCategories?: ID[] | null
  excludeSaleItems?: boolean | null
  startsAt?: string | Date | null
  expiresAt?: string | Date | null
  usageLimit?: number | null
  usageCount?: number | null
  usageLimitPerCustomer?: number | null
  allowedEmails?: string[] | null
  individualUse?: boolean | null
}

export type CouponLine = {
  key: string
  productId: ID
  categoryIds: ID[]
  /** Line total before coupons (unit x quantity) */
  total: number
  quantity: number
  onSale: boolean
}

const has = (list: ID[] | null | undefined, id: ID) => (list || []).some((x) => String(x) === String(id))

export function lineEligible(c: Coupon, line: CouponLine): boolean {
  if (c.excludeSaleItems && line.onSale) return false
  if (has(c.excludeProducts, line.productId)) return false
  if (line.categoryIds.some((cat) => has(c.excludeCategories, cat))) return false
  const productRule = (c.products || []).length > 0
  const categoryRule = (c.categories || []).length > 0
  if (!productRule && !categoryRule) return true
  return (productRule && has(c.products, line.productId)) || (categoryRule && line.categoryIds.some((cat) => has(c.categories, cat)))
}

/** Why a coupon cannot be used, or null when it can. */
export function couponError(
  c: Coupon,
  ctx: { subtotal: number; lines: CouponLine[]; now?: Date; email?: string | null; usedByCustomer?: number; others?: Coupon[] },
): string | null {
  const now = (ctx.now || new Date()).getTime()
  if (c.enabled === false) return 'This coupon is not active.'
  if (c.startsAt && now < new Date(c.startsAt).getTime()) return 'This coupon is not active yet.'
  if (c.expiresAt && now > new Date(c.expiresAt).getTime()) return 'This coupon has expired.'
  if (c.usageLimit && (c.usageCount || 0) >= c.usageLimit) return 'This coupon has been used up.'
  if (c.usageLimitPerCustomer && (ctx.usedByCustomer || 0) >= c.usageLimitPerCustomer)
    return 'You have already used this coupon.'
  if (c.minSpend && ctx.subtotal < c.minSpend) return 'Your order does not reach the minimum spend for this coupon.'
  if (c.maxSpend && ctx.subtotal > c.maxSpend) return 'Your order is above the maximum spend for this coupon.'
  const emails = (c.allowedEmails || []).map((e) => e.trim().toLowerCase()).filter(Boolean)
  if (emails.length) {
    const email = (ctx.email || '').trim().toLowerCase()
    if (!email) return 'Please enter your email address to use this coupon.'
    const ok = emails.some((p) => (p.startsWith('*@') ? email.endsWith(p.slice(1)) : p === email))
    if (!ok) return 'This coupon is not valid for your email address.'
  }
  if (c.type !== 'free_shipping' && !ctx.lines.some((l) => lineEligible(c, l)))
    return 'This coupon does not apply to the items in your basket.'
  const others = ctx.others || []
  if (others.length && (c.individualUse || others.some((o) => o.individualUse)))
    return 'This coupon cannot be used together with other coupons.'
  return null
}

export type CouponResult = {
  /** Discount per line key */
  perLine: Record<string, number>
  /** Discount per coupon code */
  perCoupon: Record<string, number>
  total: number
  freeShipping: boolean
}

/**
 * Applies valid coupons in order. Each discount is taken from what is left on a line,
 * so a line never goes below zero.
 */
export function applyCoupons(coupons: Coupon[], lines: CouponLine[]): CouponResult {
  const left: Record<string, number> = Object.fromEntries(lines.map((l) => [l.key, l.total]))
  const perLine: Record<string, number> = Object.fromEntries(lines.map((l) => [l.key, 0]))
  const perCoupon: Record<string, number> = {}
  let freeShipping = false

  const take = (key: string, want: number) => {
    const amount = Math.max(0, Math.min(left[key], Math.round(want)))
    left[key] -= amount
    perLine[key] += amount
    return amount
  }

  for (const c of coupons) {
    if (c.freeShipping || c.type === 'free_shipping') freeShipping = true
    if (c.type === 'free_shipping') {
      perCoupon[c.code] = 0
      continue
    }
    const eligible = lines.filter((l) => lineEligible(c, l))
    let given = 0
    if (c.type === 'percent') {
      const pct = Math.min(100, Math.max(0, c.amount || 0))
      for (const l of eligible) given += take(l.key, (left[l.key] * pct) / 100)
    } else if (c.type === 'fixed_product') {
      for (const l of eligible) given += take(l.key, (c.amount || 0) * l.quantity)
    } else if (c.type === 'fixed_cart') {
      const base = eligible.reduce((s, l) => s + left[l.key], 0)
      const want = Math.min(base, Math.max(0, c.amount || 0))
      let remaining = want
      eligible.forEach((l, i) => {
        const share = i === eligible.length - 1 ? remaining : Math.round((want * left[l.key]) / (base || 1))
        const got = take(l.key, Math.min(share, remaining))
        remaining -= got
        given += got
      })
    }
    perCoupon[c.code] = given
  }
  const total = Object.values(perLine).reduce((s, v) => s + v, 0)
  return { perLine, perCoupon, total, freeShipping }
}
