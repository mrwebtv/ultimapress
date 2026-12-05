/** Taxes and VAT by country and region, with tax classes. Amounts are integers (cents). */

export type TaxRate = {
  id?: string | number
  name: string
  /** ISO country code, or empty / "*" for every country */
  country?: string | null
  /** Region or state code (e.g. CA, D), or empty / "*" for the whole country */
  region?: string | null
  /** Postcodes: exact, prefix with *, or a range like 1000...1999. Empty for all. */
  postcodes?: string[] | null
  /** Percent, e.g. 23 for 23% */
  rate: number
  /** Tax class key, e.g. "standard", "reduced", "zero" */
  taxClass?: string | null
  /** Rates with a different priority are added together; within one priority only the first match counts. */
  priority?: number | null
  /** Calculated on top of the other taxes */
  compound?: boolean | null
  /** Also applies to shipping */
  shipping?: boolean | null
}

export type TaxLocation = { country?: string | null; region?: string | null; postcode?: string | null }

export type TaxLine = { name: string; rate: number; amount: number; compound: boolean }

const norm = (v?: string | null) => (v || '').trim().toUpperCase()
const any = (v?: string | null) => !v || v.trim() === '' || v.trim() === '*'

export function postcodeMatches(patterns: string[] | null | undefined, postcode?: string | null): boolean {
  const list = (patterns || []).map((p) => norm(p)).filter(Boolean)
  if (!list.length) return true
  const pc = norm(postcode).replace(/\s+/g, '')
  if (!pc) return false
  return list.some((raw) => {
    const p = raw.replace(/\s+/g, '')
    if (p.includes('...')) {
      const [a, b] = p.split('...')
      const n = Number(pc)
      if (!Number.isNaN(n) && !Number.isNaN(Number(a)) && !Number.isNaN(Number(b))) return n >= Number(a) && n <= Number(b)
      return pc >= a && pc <= b
    }
    if (p.endsWith('*')) return pc.startsWith(p.slice(0, -1))
    return pc === p
  })
}

function specificity(r: TaxRate): number {
  return (any(r.country) ? 0 : 4) + (any(r.region) ? 0 : 2) + ((r.postcodes || []).filter(Boolean).length ? 1 : 0)
}

/** The rates that apply to this place and tax class: per priority, the most specific match. */
export function matchRates(
  rates: TaxRate[],
  location: TaxLocation,
  taxClass = 'standard',
  forShipping = false,
): TaxRate[] {
  const cls = (taxClass || 'standard').trim().toLowerCase()
  const country = norm(location.country)
  const region = norm(location.region)
  const candidates = rates.filter((r) => {
    if ((r.taxClass || 'standard').trim().toLowerCase() !== cls) return false
    if (forShipping && !r.shipping) return false
    if (!any(r.country) && norm(r.country) !== country) return false
    if (!any(r.region) && norm(r.region) !== region) return false
    return postcodeMatches(r.postcodes, location.postcode)
  })
  const byPriority = new Map<number, TaxRate>()
  for (const r of candidates) {
    const p = r.priority ?? 1
    const current = byPriority.get(p)
    if (!current || specificity(r) > specificity(current)) byPriority.set(p, r)
  }
  return [...byPriority.entries()].sort((a, b) => a[0] - b[0]).map(([, r]) => r)
}

/**
 * Tax on an amount. With pricesIncludeTax the amount already contains the tax and it is
 * taken out; otherwise it is added on top. Compound rates are charged on the amount plus
 * the other taxes.
 */
export function calcTax(amount: number, rates: TaxRate[], pricesIncludeTax: boolean): { tax: number; lines: TaxLine[] } {
  if (!rates.length || amount <= 0) return { tax: 0, lines: [] }
  const simple = rates.filter((r) => !r.compound)
  const compound = rates.filter((r) => r.compound)

  // Taxes for a net amount of 1, to find the net amount when prices include tax.
  const perUnit = (net: number) => {
    const lines: { rate: TaxRate; amount: number }[] = simple.map((r) => ({ rate: r, amount: (net * r.rate) / 100 }))
    let running = net + lines.reduce((s, l) => s + l.amount, 0)
    for (const r of compound) {
      const a = (running * r.rate) / 100
      lines.push({ rate: r, amount: a })
      running += a
    }
    return { lines, gross: running }
  }

  const net = pricesIncludeTax ? amount / perUnit(1).gross : amount
  const raw = perUnit(net).lines
  const lines: TaxLine[] = raw.map((l) => ({
    name: l.rate.name,
    rate: l.rate.rate,
    amount: Math.round(l.amount),
    compound: Boolean(l.rate.compound),
  }))
  if (pricesIncludeTax) {
    // Make the rounded parts add up to exactly what is inside the price.
    const exact = Math.round(amount - net)
    const sum = lines.reduce((s, l) => s + l.amount, 0)
    if (lines.length && sum !== exact) lines[lines.length - 1].amount += exact - sum
  }
  return { tax: lines.reduce((s, l) => s + l.amount, 0), lines }
}

/** Adds tax lines with the same name and rate together, for the order and invoice. */
export function mergeTaxLines(all: TaxLine[]): TaxLine[] {
  const map = new Map<string, TaxLine>()
  for (const l of all) {
    const key = `${l.name}|${l.rate}|${l.compound}`
    const cur = map.get(key)
    if (cur) cur.amount += l.amount
    else map.set(key, { ...l })
  }
  return [...map.values()].filter((l) => l.amount !== 0)
}
