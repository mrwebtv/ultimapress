import { postcodeMatches, type TaxLocation } from './tax'

/** Shipping zones and methods. Costs are integers (cents), weights in the store's weight unit. */

export type ShippingMethod = {
  id: string
  type: 'flat' | 'free' | 'weight' | 'per_item' | 'pickup'
  title: string
  enabled?: boolean | null
  /** flat: the cost; per_item: added once per order on top of the per-item cost; weight: handling fee */
  cost?: number | null
  /** free: free when the order (after discounts) reaches this. Empty = always free. */
  minAmount?: number | null
  /** free: also needs a free-shipping coupon */
  requiresCoupon?: boolean | null
  perItemCost?: number | null
  /** weight: cost for orders up to each weight, smallest first; heavier than the last uses the last */
  weightRates?: { upTo: number; cost: number }[] | null
  pickupAddress?: string | null
  taxable?: boolean | null
  /** The cost already includes tax. Empty = the same as the store's product prices. */
  priceIncludesTax?: boolean | null
}

export type ShippingZone = {
  id: string | number
  name: string
  /** ISO country codes. Empty = everywhere (put it last as "rest of the world"). */
  countries?: string[] | null
  /** "COUNTRY:REGION" codes, e.g. US:CA. Empty = the whole country. */
  regions?: string[] | null
  postcodes?: string[] | null
  order?: number | null
  methods?: ShippingMethod[] | null
}

export type ShippingRate = {
  id: string
  zoneId: string | number
  methodId: string
  type: ShippingMethod['type']
  title: string
  /** The cost as entered for the method */
  cost: number
  taxable: boolean
  /** The cost already includes tax; null = the same as the store's product prices */
  includesTax: boolean | null
  /** What the delivery line shows for this choice (set by the quote, with tax worked out) */
  displayCost?: number
  pickupAddress?: string | null
}

export type ShippingPackage = {
  /** Value of the items after discounts */
  amount: number
  weight: number
  itemCount: number
  freeShippingCoupon?: boolean
}

const up = (v?: string | null) => (v || '').trim().toUpperCase()

export function zoneMatches(zone: ShippingZone, loc: TaxLocation): boolean {
  const country = up(loc.country)
  const countries = (zone.countries || []).map(up).filter(Boolean)
  if (countries.length && !countries.includes(country)) return false
  const regions = (zone.regions || []).map(up).filter(Boolean)
  if (regions.length && !regions.includes(`${country}:${up(loc.region)}`)) return false
  return postcodeMatches(zone.postcodes, loc.postcode)
}

/** The first matching zone by order; zones without countries are tried last. */
export function findZone(zones: ShippingZone[], loc: TaxLocation): ShippingZone | null {
  const sorted = [...zones].sort((a, b) => {
    const aw = (a.countries || []).length ? 0 : 1
    const bw = (b.countries || []).length ? 0 : 1
    return aw - bw || (a.order ?? 0) - (b.order ?? 0)
  })
  return sorted.find((z) => zoneMatches(z, loc)) || null
}

export function methodCost(m: ShippingMethod, pkg: ShippingPackage): number | null {
  switch (m.type) {
    case 'flat':
      return Math.max(0, m.cost || 0)
    case 'pickup':
      return Math.max(0, m.cost || 0)
    case 'free': {
      const minOk = !m.minAmount || pkg.amount >= m.minAmount
      if (m.requiresCoupon) return pkg.freeShippingCoupon && minOk ? 0 : null
      return minOk ? 0 : null
    }
    case 'per_item':
      return Math.max(0, (m.cost || 0) + (m.perItemCost || 0) * pkg.itemCount)
    case 'weight': {
      const rates = [...(m.weightRates || [])].filter((r) => r && r.upTo > 0).sort((a, b) => a.upTo - b.upTo)
      if (!rates.length) return Math.max(0, m.cost || 0)
      const band = rates.find((r) => pkg.weight <= r.upTo) || rates[rates.length - 1]
      return Math.max(0, band.cost + (m.cost || 0))
    }
    default:
      return null
  }
}

/** Every shipping choice for this address and parcel, cheapest first. */
export function shippingRates(zones: ShippingZone[], loc: TaxLocation, pkg: ShippingPackage): ShippingRate[] {
  const zone = findZone(zones, loc)
  if (!zone) return []
  const out: ShippingRate[] = []
  for (const m of zone.methods || []) {
    if (m.enabled === false) continue
    const cost = methodCost(m, pkg)
    if (cost === null) continue
    out.push({
      id: `${zone.id}:${m.id}`,
      zoneId: zone.id,
      methodId: m.id,
      type: m.type,
      title: m.title,
      cost: m.type === 'flat' && pkg.freeShippingCoupon ? 0 : cost,
      taxable: m.taxable !== false && m.type !== 'free',
      includesTax: typeof m.priceIncludesTax === 'boolean' ? m.priceIncludesTax : null,
      pickupAddress: m.pickupAddress,
    })
  }
  return out.sort((a, b) => a.cost - b.cost)
}
