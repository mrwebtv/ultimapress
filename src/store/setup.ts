import type { Payload } from 'payload'

import { EMAIL_DEFAULTS } from './email/defaults'

/**
 * Makes what a new shop needs the first time the Store switch is turned on: the editable
 * store emails, the usual tax classes and one shipping zone for everywhere. Never changes
 * anything the owner already has.
 */
export async function ensureStoreDefaults(payload: Payload) {
  const count = (collection: 'store-emails' | 'tax-classes' | 'shipping-zones', where = {}) =>
    payload.count({ collection, where, overrideAccess: true }).then((r) => r.totalDocs)

  for (const d of EMAIL_DEFAULTS) {
    if (await count('store-emails', { event: { equals: d.event } })) continue
    await payload
      .create({ collection: 'store-emails', overrideAccess: true, data: { title: d.title, event: d.event, recipient: d.recipient, enabled: true, subject: d.subject, heading: d.heading, body: d.body } as never })
      .catch((err) => payload.logger.warn({ msg: `Store email ${d.event} not created`, err }))
  }

  if (!(await count('tax-classes'))) {
    for (const [title, key] of [
      ['Standard rate', 'standard'],
      ['Reduced rate', 'reduced'],
      ['Zero rate', 'zero'],
    ]) {
      await payload.create({ collection: 'tax-classes', overrideAccess: true, data: { title, key } as never }).catch(() => null)
    }
  }

  if (!(await count('shipping-zones'))) {
    await payload
      .create({
        collection: 'shipping-zones',
        overrideAccess: true,
        data: {
          name: 'Everywhere',
          countries: [],
          order: 100,
          methods: [
            { title: 'Standard delivery', type: 'flat', cost: 5, enabled: true },
            { title: 'Free delivery', type: 'free', minAmount: 50, enabled: true },
            { title: 'Collect from the shop', type: 'pickup', cost: 0, enabled: false },
          ],
        } as never,
      })
      .catch((err) => payload.logger.warn({ msg: 'Default shipping zone not created', err }))
  }
}
