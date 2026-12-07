import { describe, expect, it } from 'vitest'

import { addPlan, linePlan, parsePlan, planLabel, productSubscription, subscriptionUnitPrice } from '../../src/store/subscriptions/plans'

const minor = (v: unknown) => Math.round(Number(v || 0) * 100)

describe('subscription plans', () => {
  it('reads plans', () => {
    expect(parsePlan('1:month')).toEqual({ every: 1, unit: 'month' })
    expect(parsePlan('0:month')).toBeNull()
    expect(parsePlan('1:fortnight')).toBeNull()
    expect(planLabel({ every: 2, unit: 'week' })).toBe('every 2 weeks')
  })
  it('adds months without skipping short months', () => {
    expect(addPlan(new Date('2026-01-31T10:00:00Z'), { every: 1, unit: 'month' }).toISOString()).toBe('2026-02-28T10:00:00.000Z')
    expect(addPlan(new Date('2028-01-31T10:00:00Z'), { every: 1, unit: 'month' }).toISOString()).toBe('2028-02-29T10:00:00.000Z')
    expect(addPlan(new Date('2026-03-15T00:00:00Z'), { every: 2, unit: 'week' }).toISOString()).toBe('2026-03-29T00:00:00.000Z')
    expect(addPlan(new Date('2026-12-07T00:00:00Z'), { every: 1, unit: 'year' }).toISOString()).toBe('2027-12-07T00:00:00.000Z')
  })
  it('subscription-only products always get a plan; optional ones only when chosen', () => {
    const only = productSubscription({ subscription: { mode: 'only', plans: [{ every: 1, unit: 'week' }] } }, minor)
    expect(linePlan(only, null)).toEqual({ every: 1, unit: 'week' })
    const optional = productSubscription({ subscription: { mode: 'optional', plans: [{ every: 1, unit: 'month' }, { every: 2, unit: 'month' }] } }, minor)
    expect(linePlan(optional, null)).toBeNull()
    expect(linePlan(optional, '2:month')).toEqual({ every: 2, unit: 'month' })
    expect(linePlan(optional, '3:month')).toBeNull()
    expect(linePlan(productSubscription({}, minor), '1:month')).toBeNull()
  })
  it('prices: subscriber discount, trial and sign-up fee', () => {
    const save = productSubscription({ subscription: { mode: 'optional', discountPercent: 10 } }, minor)
    expect(subscriptionUnitPrice(2000, save)).toEqual({ renewal: 1800, first: 1800 })
    const trial = productSubscription({ subscription: { mode: 'only', trialDays: 14, signUpFee: 5 } }, minor)
    expect(subscriptionUnitPrice(1000, trial)).toEqual({ renewal: 1000, first: 500 })
    // Trials and sign-up fees are for subscription-only products.
    const optionalTrial = productSubscription({ subscription: { mode: 'optional', trialDays: 14, signUpFee: 5 } }, minor)
    expect(subscriptionUnitPrice(1000, optionalTrial)).toEqual({ renewal: 1000, first: 1000 })
  })
})
