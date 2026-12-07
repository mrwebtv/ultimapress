/**
 * Subscription plans: how often a product is delivered or charged, and what it costs.
 * Pure functions (no database), unit-tested in tests/int/subscriptions.int.spec.ts.
 *
 * A plan is written "<every>:<unit>", e.g. "1:month" (every month) or "2:week".
 */

export type PlanUnit = 'day' | 'week' | 'month' | 'year'
export type Plan = { every: number; unit: PlanUnit }

export type SubscriptionMode = 'none' | 'only' | 'optional'

/** A product's subscription settings, as saved on the product (prices in minor units here). */
export type ProductSubscription = {
  mode: SubscriptionMode
  plans: Plan[]
  /** % off each subscription delivery (Subscribe & Save). */
  discountPercent: number
  /** Free days before the first payment (subscription-only products). */
  trialDays: number
  /** Charged once, with the first order (subscription-only products). */
  signUpFee: number
  /** Number of payments after which the subscription ends (0 = until cancelled). */
  length: number
}

const UNITS: PlanUnit[] = ['day', 'week', 'month', 'year']

export const planKey = (p: Plan) => `${p.every}:${p.unit}`

export function parsePlan(v: unknown): Plan | null {
  const m = /^(\d{1,3}):(day|week|month|year)$/.exec(String(v ?? ''))
  if (!m) return null
  const every = Number(m[1])
  if (every < 1 || every > 365) return null
  return { every, unit: m[2] as PlanUnit }
}

export function planLabel(p: Plan): string {
  if (p.every === 1) return { day: 'every day', week: 'every week', month: 'every month', year: 'every year' }[p.unit]
  return `every ${p.every} ${p.unit}s`
}

/** The next date after `from`. Month ends stay sensible: 31 January + 1 month = 28/29 February. */
export function addPlan(from: Date, p: Plan, times = 1): Date {
  const d = new Date(from.getTime())
  const n = p.every * times
  if (p.unit === 'day') d.setUTCDate(d.getUTCDate() + n)
  else if (p.unit === 'week') d.setUTCDate(d.getUTCDate() + 7 * n)
  else {
    const months = p.unit === 'month' ? n : 12 * n
    const day = d.getUTCDate()
    d.setUTCDate(1)
    d.setUTCMonth(d.getUTCMonth() + months)
    const last = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate()
    d.setUTCDate(Math.min(day, last))
  }
  return d
}

type Doc = Record<string, unknown>

/** Reads a product's Subscription tab. `toMinor` turns admin prices (19.99) into minor units. */
export function productSubscription(product: Doc | null | undefined, toMinor: (v: unknown) => number): ProductSubscription {
  const s = ((product?.subscription as Doc | undefined) || {}) as Doc
  const mode = (['only', 'optional'].includes(String(s.mode)) ? s.mode : 'none') as SubscriptionMode
  const plans: Plan[] = []
  for (const row of (s.plans as Doc[] | undefined) || []) {
    const every = Math.floor(Number(row.every) || 1)
    const unit = UNITS.includes(row.unit as PlanUnit) ? (row.unit as PlanUnit) : 'month'
    const p = parsePlan(`${every}:${unit}`)
    if (p && !plans.some((x) => planKey(x) === planKey(p))) plans.push(p)
  }
  if (mode !== 'none' && !plans.length) plans.push({ every: 1, unit: 'month' })
  return {
    mode,
    plans,
    discountPercent: Math.max(0, Math.min(90, Number(s.discountPercent) || 0)),
    trialDays: mode === 'only' ? Math.max(0, Math.min(365, Math.floor(Number(s.trialDays) || 0))) : 0,
    signUpFee: mode === 'only' ? Math.max(0, toMinor(s.signUpFee)) : 0,
    length: Math.max(0, Math.min(1000, Math.floor(Number(s.length) || 0))),
  }
}

/**
 * The plan a basket line ends up on: the one chosen if the product offers it, the first plan for
 * subscription-only products, or none (a one-off purchase).
 */
export function linePlan(sub: ProductSubscription, chosen: unknown): Plan | null {
  if (sub.mode === 'none') return null
  const p = parsePlan(chosen)
  const offered = p && sub.plans.find((x) => planKey(x) === planKey(p))
  if (offered) return offered
  return sub.mode === 'only' ? sub.plans[0] : null
}

/**
 * Unit prices for a subscription line.
 * `renewal`: what each later payment costs (the subscriber discount applied).
 * `first`: what the first order charges (free during a trial, plus any sign-up fee).
 */
export function subscriptionUnitPrice(unit: number, sub: ProductSubscription) {
  const renewal = Math.round((unit * (100 - sub.discountPercent)) / 100)
  // The sign-up fee is per item, like the price.
  const first = (sub.trialDays > 0 ? 0 : renewal) + sub.signUpFee
  return { renewal, first }
}
