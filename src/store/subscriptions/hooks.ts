import { ValidationError, type CollectionBeforeChangeHook } from 'payload'

import { paymentConnector } from '../payments'
import { parsePlan, planLabel } from './plans'

type Doc = Record<string, unknown>

/** Keeps the title and schedule label right, and dates when a subscription stops. */
export const subscriptionBeforeChange: CollectionBeforeChangeHook = ({ data, originalDoc, collection }) => {
  // The way to pay must be able to take the renewals. A saved card belongs to the provider that
  // saved it, so moving to another provider that charges automatically needs the customer.
  const method = data.paymentMethod ?? originalDoc?.paymentMethod
  const renewal = data.renewal ?? originalDoc?.renewal ?? 'automatic'
  const changed = originalDoc && (method !== originalDoc.paymentMethod || renewal !== originalDoc.renewal)
  if (changed || !originalDoc) {
    const c = paymentConnector(method)
    const fail = (message: string) => {
      throw new ValidationError({ collection: collection.slug, errors: [{ message, path: 'paymentMethod' }] })
    }
    if (!c) fail('Choose a way to pay.')
    else if (renewal === 'automatic' && !c.recurring)
      fail(`${c.label} cannot charge renewals automatically. Choose "Paid by the customer each time" with bank transfer or cash on delivery, or keep the card.`)
    else if (renewal === 'manual' && !c.offline) fail(`With "Paid by the customer each time", choose bank transfer or cash on delivery.`)
    else if (originalDoc && renewal === 'automatic' && method !== originalDoc.paymentMethod)
      fail('A card or account for another provider can only be saved by the customer: ask them to use "Change payment method" in their account.')
  }

  const plan = parsePlan(`${data.every ?? originalDoc?.every}:${data.unit ?? originalDoc?.unit}`)
  if (plan) data.planLabel = planLabel(plan).replace(/^./, (c) => c.toUpperCase())
  const items = ((data.items ?? originalDoc?.items) as Doc[] | undefined) || []
  const first = items[0]
  if (first) {
    const name = String(first.title || 'Subscription')
    data.title = items.length > 1 ? `${name} + ${items.length - 1} more` : `${name}${Number(first.quantity) > 1 ? ` × ${first.quantity}` : ''}`
  }
  const status = data.status ?? originalDoc?.status
  if ((status === 'cancelled' || status === 'pending_cancel') && !(data.cancelledAt ?? originalDoc?.cancelledAt)) {
    data.cancelledAt = new Date().toISOString()
  }
  if (status === 'active' && originalDoc?.status === 'pending_cancel') data.cancelledAt = null
  return data
}
