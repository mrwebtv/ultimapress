import type { TextField } from 'payload'

import { paymentConnectors } from '.'

/** The "payment method" field of orders and transactions: any connector's ID, plus free and manual. */
export function paymentMethodField(overrides: { admin?: TextField['admin'] } = {}): TextField {
  const options = [
    ...paymentConnectors().map((c) => ({ label: c.label, value: c.id })),
    { label: 'Paid in full with a gift card or points', value: 'free' },
    { label: 'Other (entered by hand)', value: 'manual' },
  ]
  const field: TextField = {
    name: 'paymentMethod',
    type: 'text',
    index: true,
    maxLength: 32,
    admin: {
      ...overrides.admin,
      components: {
        Field: { path: '@/components/admin/Store/PaymentMethod#PaymentMethodField', clientProps: { options } },
        Cell: { path: '@/components/admin/Store/PaymentMethod#PaymentMethodCell', clientProps: { labels: Object.fromEntries(options.map((o) => [o.value, o.label])) } },
      },
    },
  }
  return field
}
