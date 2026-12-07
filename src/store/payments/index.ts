/**
 * Every way to pay in the shop: the built-in connectors plus the site's own
 * (src/features/index.ts, `payments`). See ./types.ts for how a connector works.
 */
import type { Payload, PayloadRequest } from 'payload'

import siteFeatures from '@/features'
import type { StoreSettingsData } from '../settings'
import { BUILT_IN_CONNECTORS } from './builtIn'
import type { PaymentConnector, PaymentContext } from './types'

export type * from './types'
export { verifyStripeSignature } from './gateways'

const ID = /^[a-z][a-z0-9_]{1,31}$/
const RESERVED = new Set(['free', 'manual'])

/** All connectors, built in first. A site connector cannot replace a built-in one. */
export function paymentConnectors(): PaymentConnector[] {
  const out = [...BUILT_IN_CONNECTORS]
  const seen = new Set(out.map((c) => c.id))
  for (const c of siteFeatures.payments ?? []) {
    if (!c || !ID.test(c.id) || RESERVED.has(c.id) || seen.has(c.id)) continue
    seen.add(c.id)
    out.push(c)
  }
  return out
}

export const paymentConnector = (id: unknown): PaymentConnector | undefined =>
  typeof id === 'string' ? paymentConnectors().find((c) => c.id === id) : undefined

export const paymentContext = (payload: Payload, settings: StoreSettingsData, req?: PayloadRequest): PaymentContext => ({ payload, settings, req })

/** Names of all connectors (and the two non-provider methods), for the admin. */
export const paymentLabel = (id: unknown): string =>
  id === 'free' ? 'Paid in full with a gift card or points' : id === 'manual' ? 'Other (entered by hand)' : paymentConnector(id)?.label || String(id || '')

export type PaymentOptions = {
  /** Ways to pay switched on, by ID, with their name at checkout. */
  payments: Record<string, string>
  /** Those that renew subscriptions automatically. */
  recurring: string[]
  /** Those where the customer pays each renewal themselves (bank transfer, cash on delivery). */
  manual: string[]
  /** Currencies each one accepts, when limited. */
  currencies: Record<string, string[]>
}

/** What a customer can choose at checkout. */
export async function paymentOptions(ctx: PaymentContext): Promise<PaymentOptions> {
  const out: PaymentOptions = { payments: {}, recurring: [], manual: [], currencies: {} }
  for (const c of paymentConnectors()) {
    let title: string | null = null
    try {
      title = await c.title(ctx)
    } catch (err) {
      ctx.payload.logger.error({ err, connector: c.id }, 'Payment connector failed to load')
    }
    if (!title) continue
    out.payments[c.id] = title
    if (c.recurring) out.recurring.push(c.id)
    else if (c.offline) out.manual.push(c.id)
    if (c.currencies?.length) out.currencies[c.id] = c.currencies.map((x) => x.toUpperCase())
  }
  return out
}

/** The shop's public settings with the ways to pay filled in (what the browser gets). */
export async function browserStoreSettings(payload: Payload, settings: StoreSettingsData, req?: PayloadRequest) {
  const { publicStoreSettings } = await import('../settings')
  const options = await paymentOptions(paymentContext(payload, settings, req))
  return {
    ...publicStoreSettings(settings),
    payments: options.payments,
    /** Ways to pay that renew subscriptions automatically. */
    recurringPayments: options.recurring,
    /** Ways to pay where the customer pays each renewal (bank transfer, cash on delivery). */
    manualRenewalPayments: options.manual,
  }
}
