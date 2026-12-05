/**
 * Store maths, kept free of Payload so it can be unit tested (tests/int/store-*.int.spec.ts).
 * Every amount is an integer in the smallest unit of the order's currency (cents).
 */

export type ID = string | number

export type Priceable = {
  /** Regular price */
  price?: number | null
  salePrice?: number | null
  saleStart?: string | Date | null
  saleEnd?: string | Date | null
}

export type TierPrice = { minQty: number; type: 'percent' | 'fixed'; value: number }
export type GroupPrice = { group: ID; price: number }

export type ProductPricing = Priceable & {
  groupPrices?: GroupPrice[] | null
  tierPrices?: TierPrice[] | null
}

export type PriceContext = {
  now?: Date
  customerGroup?: { id: ID; discountPercent?: number | null } | null
}

export type UnitPrice = {
  /** What the customer pays for one, before coupons */
  unit: number
  /** The regular price, for a crossed-out "was" price */
  regular: number
  onSale: boolean
}

const time = (d: string | Date | null | undefined) => (d ? new Date(d).getTime() : NaN)

/** True when a sale price is set and today is inside its dates (either date may be empty). */
export function saleActive(p: Priceable, now = new Date()): boolean {
  if (p.salePrice === null || p.salePrice === undefined || p.salePrice < 0) return false
  if (p.price !== null && p.price !== undefined && p.salePrice >= p.price) return false
  const t = now.getTime()
  const start = time(p.saleStart)
  const end = time(p.saleEnd)
  if (!Number.isNaN(start) && t < start) return false
  if (!Number.isNaN(end) && t > end) return false
  return true
}

/** The best quantity discount for this quantity (the highest minimum that is reached). */
export function tierFor(tiers: TierPrice[] | null | undefined, qty: number): TierPrice | null {
  let best: TierPrice | null = null
  for (const t of tiers || []) {
    if (!t || !(t.minQty > 0) || qty < t.minQty) continue
    if (!best || t.minQty > best.minQty) best = t
  }
  return best
}

/**
 * The price of one item: the variant's own prices when it has them, otherwise the
 * product's; then the customer group's price or discount, the sale, and the quantity
 * discount, whichever gives the lowest price.
 */
export function unitPrice(
  product: ProductPricing,
  variant: Priceable | null | undefined,
  quantity: number,
  ctx: PriceContext = {},
): UnitPrice {
  const now = ctx.now || new Date()
  const source: Priceable =
    variant && variant.price !== null && variant.price !== undefined ? variant : product
  const regular = Math.max(0, Math.round(source.price || 0))
  let unit = regular
  let onSale = false

  const groupId = ctx.customerGroup?.id
  const groupPrice =
    groupId !== undefined && groupId !== null
      ? (product.groupPrices || []).find((g) => String(g.group) === String(groupId))
      : undefined

  if (groupPrice && groupPrice.price >= 0) {
    unit = Math.min(unit, Math.round(groupPrice.price))
  } else if (ctx.customerGroup?.discountPercent) {
    const pct = Math.min(100, Math.max(0, ctx.customerGroup.discountPercent))
    unit = Math.round(unit * (1 - pct / 100))
  }

  if (saleActive(source, now) && (source.salePrice as number) < unit) {
    unit = Math.round(source.salePrice as number)
    onSale = true
  }

  const tier = tierFor(product.tierPrices, quantity)
  if (tier) {
    const tiered =
      tier.type === 'percent'
        ? Math.round(unit * (1 - Math.min(100, Math.max(0, tier.value)) / 100))
        : Math.round(tier.value)
    if (tiered >= 0 && tiered < unit) unit = tiered
  }

  return { unit: Math.max(0, unit), regular, onSale }
}

/** Extra options chosen by the customer (text, dropdown, checkbox, date, file), each with an optional extra price. */
export type CustomOption = {
  id: string
  label: string
  type: 'text' | 'textarea' | 'select' | 'checkbox' | 'date' | 'file'
  required?: boolean | null
  extraPrice?: number | null
  maxLength?: number | null
  choices?: { label: string; extraPrice?: number | null }[] | null
}

export type ChosenOption = { id: string; value: string }

export type ResolvedOption = { id: string; label: string; value: string; extraPrice: number }

/**
 * Checks the customer's choices against the product's options and works out their
 * extra price. Returns an error message when something required is missing or invalid.
 */
export function resolveOptions(
  defs: CustomOption[] | null | undefined,
  chosen: ChosenOption[] | null | undefined,
): { options: ResolvedOption[]; extra: number; error?: string } {
  const out: ResolvedOption[] = []
  let extra = 0
  const byId = new Map((chosen || []).map((c) => [String(c.id), String(c.value ?? '').trim()]))
  for (const def of defs || []) {
    const value = byId.get(def.id) || ''
    if (!value || (def.type === 'checkbox' && value !== 'yes')) {
      if (def.required) return { options: [], extra: 0, error: `Please fill in "${def.label}".` }
      continue
    }
    const max = def.maxLength && def.maxLength > 0 ? def.maxLength : 500
    if (value.length > max) return { options: [], extra: 0, error: `"${def.label}" is too long.` }
    let price = Math.max(0, def.extraPrice || 0)
    if (def.type === 'select') {
      const choice = (def.choices || []).find((c) => c.label === value)
      if (!choice) return { options: [], extra: 0, error: `Please choose a valid "${def.label}".` }
      price = Math.max(0, choice.extraPrice ?? def.extraPrice ?? 0)
    }
    if (def.type === 'date' && !/^\d{4}-\d{2}-\d{2}$/.test(value))
      return { options: [], extra: 0, error: `Please enter a valid date for "${def.label}".` }
    out.push({ id: def.id, label: def.label, value, extraPrice: price })
    extra += price
  }
  return { options: out, extra }
}

/** Every combination of the chosen attribute values, e.g. sizes x colours. */
export function combinations<T>(lists: T[][]): T[][] {
  const clean = lists.filter((l) => l.length > 0)
  if (!clean.length) return []
  return clean.reduce<T[][]>((acc, list) => acc.flatMap((combo) => list.map((v) => [...combo, v])), [[]])
}

/** Stock status shown to customers. */
export type StockInfo = {
  manageStock?: boolean | null
  inventory?: number | null
  backorders?: 'no' | 'notify' | 'yes' | null
}

export function stockStatus(s: StockInfo): 'in_stock' | 'out_of_stock' | 'backorder' {
  if (!s.manageStock) return 'in_stock'
  if ((s.inventory || 0) > 0) return 'in_stock'
  return s.backorders && s.backorders !== 'no' ? 'backorder' : 'out_of_stock'
}

/** Can this many be bought? Returns an error message, or null when it is fine. */
export function checkQuantity(
  s: StockInfo & { minQty?: number | null; maxQty?: number | null },
  quantity: number,
  name: string,
): string | null {
  if (!Number.isInteger(quantity) || quantity < 1) return 'Please choose a quantity of at least 1.'
  if (s.minQty && quantity < s.minQty) return `The minimum for ${name} is ${s.minQty}.`
  if (s.maxQty && quantity > s.maxQty) return `The maximum for ${name} is ${s.maxQty}.`
  if (s.manageStock && (!s.backorders || s.backorders === 'no')) {
    const left = Math.max(0, s.inventory || 0)
    if (left <= 0) return `${name} is out of stock.`
    if (quantity > left) return `Only ${left} of ${name} left in stock.`
  }
  return null
}
