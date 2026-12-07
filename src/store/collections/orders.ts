import crypto from 'crypto'
import type { CollectionConfig, Field } from 'payload'
import { amountField } from '@payloadcms/plugin-ecommerce'

import { shopAdmin, shopAdminField, shopStaff, staffOrOwner } from '../access'
import { internal } from '../fields'
import { ORDER_STATUSES } from './shop'
import { takeField } from './products'
import { pluginCurrencies } from '../currenciesConfig'
import { orderAfterChange, orderBeforeChange } from '../orders'
import { paymentMethodField } from '../payments/field'
import { paymentConnectors } from '../payments'

const money = (name: string, label: string, extra: Record<string, unknown> = {}): Field =>
  amountField({
    currenciesConfig: pluginCurrencies,
    overrides: { name, label, defaultValue: 0, ...(extra as object) } as never,
  }) as Field

/**
 * Orders: the plugin's orders (items, addresses, customer, transactions, amount and
 * currency) with statuses, totals, tax lines, refunds, notes, tracking and invoices.
 */
export const ordersOverride = ({ defaultCollection }: { defaultCollection: CollectionConfig }): CollectionConfig => {
  const plugin = defaultCollection.fields
  const items = takeField(plugin, 'items') as Field & { fields: Field[] }
  const shippingAddress = takeField(plugin, 'shippingAddress') as Field & { fields: Field[] }
  const customer = takeField(plugin, 'customer') as Field
  const customerEmail = takeField(plugin, 'customerEmail') as Field
  const transactions = takeField(plugin, 'transactions') as Field
  const amount = takeField(plugin, 'amount') as Field
  const currency = takeField(plugin, 'currency') as Field

  const itemFields: Field[] = [
    { name: 'title', type: 'text' },
    {
      type: 'row',
      fields: [
        ...items.fields.filter((f) => 'name' in f && ['product', 'variant'].includes(f.name)),
        { name: 'sku', label: 'SKU', type: 'text' },
      ],
    },
    {
      type: 'row',
      fields: [
        ...items.fields.filter((f) => 'name' in f && f.name === 'quantity'),
        money('unitPrice', 'Price each'),
        money('discount', 'Discount'),
        money('tax', 'Tax'),
        money('total', 'Line total'),
      ],
    },
    // Only when the customer chose options (size, engraving...): an empty box says nothing.
    { name: 'options', label: 'Chosen options', type: 'json', admin: { readOnly: true, condition: (_, sibling) => Array.isArray(sibling?.options) && sibling.options.length > 0 } },
    {
      type: 'row',
      fields: [
        { name: 'taxClass', type: 'text', admin: { hidden: true } },
        { name: 'shippable', type: 'checkbox', defaultValue: true, admin: { hidden: true } },
        { name: 'plan', label: 'Subscription', type: 'text', admin: { readOnly: true, description: 'How often, for subscription items (e.g. 1:month).' } },
        { name: 'chosenOptions', type: 'json', admin: { disabled: true } },
        { name: 'refundedQty', label: 'Refunded', type: 'number', defaultValue: 0, admin: { readOnly: true } },
        { name: 'giftCard', type: 'json', admin: { hidden: true } },
      ],
    },
  ]

  const addressCopy = (name: string, label: string): Field => ({
    ...(shippingAddress as object),
    name,
    label,
    fields: shippingAddress.fields,
  }) as Field

  return {
    ...defaultCollection,
    labels: { singular: 'Order', plural: 'Orders' },
    access: {
      read: staffOrOwner('customer'),
      create: shopStaff,
      update: shopStaff,
      delete: shopAdmin,
    },
    admin: {
      ...defaultCollection.admin,
      group: 'Store',
      useAsTitle: 'orderNumber',
      defaultColumns: ['orderNumber', 'customerName', 'status', 'amount', 'paymentMethod', 'createdAt'],
      listSearchableFields: ['orderNumber', 'customerEmail', 'customerName'],
      description: undefined,
      components: {
        edit: {
          beforeDocumentControls: [
            {
              path: '@/components/admin/Store/OrderActions#OrderActions',
              // Ways to pay that can send money back, with their names.
              clientProps: { refundable: Object.fromEntries(paymentConnectors().filter((c) => c.refund).map((c) => [c.id, c.label])) },
            },
          ],
        },
      },
    },
    fields: [
      {
        type: 'row',
        fields: [
          { name: 'orderNumber', label: 'Order', type: 'text', unique: true, index: true, admin: { width: '33%', readOnly: true } },
          {
            name: 'status',
            type: 'select',
            required: true,
            defaultValue: 'pending',
            index: true,
            options: ORDER_STATUSES.map((s) => ({ ...s })),
            admin: { width: '33%', description: 'Choosing Refunded only changes the status. To send money back, use Refund… at the top.' },
          },
          {
            name: 'customStatus',
            label: 'Your status',
            type: 'relationship',
            relationTo: 'order-statuses',
            admin: { width: '33%', description: 'Optional. Overrides the status above with one of yours.' },
          },
        ],
      },
      {
        type: 'tabs',
        tabs: [
          {
            label: 'Items',
            fields: [
              {
                name: 'recalculate',
                label: 'Fill in prices and totals from the products when I save',
                type: 'checkbox',
                defaultValue: false,
                admin: { description: 'For orders made by hand: add the items, tick this and save.' },
              },
              { ...(items as object), fields: itemFields, admin: { initCollapsed: false } } as Field,
              {
                name: 'coupons',
                type: 'array',
                admin: { readOnly: true, condition: (d) => Boolean(d?.coupons?.length) },
                fields: [
                  {
                    type: 'row',
                    fields: [
                      { name: 'code', type: 'text' },
                      money('amount', 'Discount'),
                      { name: 'coupon', type: 'relationship', relationTo: 'coupons' },
                    ],
                  },
                ],
              },
              {
                name: 'giftCards',
                label: 'Gift cards used',
                type: 'array',
                admin: { readOnly: true, condition: (d) => Boolean(d?.giftCards?.length) },
                fields: [
                  {
                    type: 'row',
                    fields: [{ name: 'code', type: 'text' }, money('amount', 'Used'), { name: 'card', type: 'relationship', relationTo: 'gift-cards' }],
                  },
                ],
              },
              {
                name: 'taxLines',
                label: 'Taxes',
                type: 'array',
                admin: { readOnly: true },
                fields: [
                  {
                    type: 'row',
                    fields: [{ name: 'name', type: 'text' }, { name: 'rate', type: 'number' }, money('amount', 'Amount')],
                  },
                ],
              },
              {
                type: 'row',
                fields: [money('subtotal', 'Subtotal'), money('discountTotal', 'Discounts'), money('shippingTotal', 'Shipping')],
              },
              {
                type: 'row',
                fields: [
                  money('taxTotal', 'Tax'),
                  money('shippingTax', 'Tax on shipping', { admin: { readOnly: true, description: 'Part of the tax above.' } }),
                  money('giftCardTotal', 'Paid with gift cards'),
                  money('pointsTotal', 'Paid with points'),
                ],
              },
              {
                type: 'row',
                fields: [
                  money('feeTotal', 'Fees'),
                  money('refundedTotal', 'Refunded', { admin: { readOnly: true } }),
                  { name: 'pricesIncludeTax', type: 'checkbox', defaultValue: true, admin: { readOnly: true, style: { alignSelf: 'flex-end' } } },
                ],
              },
              { name: 'customerNote', label: 'Note from the customer', type: 'textarea', admin: { readOnly: true } },
            ],
          },
          {
            label: 'Customer',
            fields: [
              {
                type: 'row',
                fields: [
                  { name: 'customerName', label: 'Name', type: 'text', admin: { width: '50%' } },
                  { name: 'customerPhone', label: 'Phone', type: 'text', admin: { width: '50%' } },
                ],
              },
              addressCopy('billingAddress', 'Billing address'),
              shippingAddress,
              {
                name: 'shippingMethod',
                type: 'group',
                fields: [
                  {
                    type: 'row',
                    fields: [
                      { name: 'title', type: 'text' },
                      { name: 'type', type: 'text', admin: { readOnly: true } },
                      { name: 'id', label: 'Code', type: 'text', admin: { readOnly: true } },
                    ],
                  },
                  { name: 'pickupAddress', type: 'textarea', admin: { condition: (_, s) => s?.type === 'pickup' } },
                ],
              },
            ],
          },
          {
            label: 'Payment',
            fields: [
              {
                type: 'row',
                fields: [
                  paymentMethodField({ admin: { width: '33%' } }),
                  {
                    name: 'paymentStatus',
                    type: 'select',
                    defaultValue: 'unpaid',
                    index: true,
                    options: [
                      { label: 'Not paid', value: 'unpaid' },
                      { label: 'Paid', value: 'paid' },
                      { label: 'Partly refunded', value: 'partially_refunded' },
                      { label: 'Refunded', value: 'refunded' },
                    ],
                    admin: { width: '33%' },
                  },
                  { name: 'paidAt', type: 'date', admin: { width: '33%', date: { pickerAppearance: 'dayAndTime' } } },
                ],
              },
              internal({ name: 'paymentReference', label: 'Payment reference', type: 'text', admin: { description: "The payment provider's payment ID." } }),
              internal({ name: 'paymentSession', type: 'text', admin: { hidden: true } }),
              { name: 'exchangeRate', type: 'number', defaultValue: 1, admin: { readOnly: true, description: 'Store currency → order currency.' } },
              {
                type: 'row',
                fields: [
                  { name: 'pointsUsed', type: 'number', defaultValue: 0, admin: { readOnly: true } },
                  { name: 'pointsEarned', type: 'number', defaultValue: 0, admin: { readOnly: true } },
                ],
              },
              transactions,
              {
                name: 'refunds',
                type: 'array',
                admin: { readOnly: true, description: 'Use the Refund button at the top to refund.' },
                fields: [
                  {
                    type: 'row',
                    fields: [
                      money('amount', 'Amount'),
                      { name: 'date', type: 'date', admin: { date: { pickerAppearance: 'dayAndTime' } } },
                      { name: 'restocked', type: 'checkbox' },
                    ],
                  },
                  { name: 'reason', type: 'text' },
                  { name: 'items', type: 'json' },
                  internal({ name: 'gatewayId', label: 'Gateway refund ID', type: 'text' }),
                  { name: 'by', type: 'relationship', relationTo: 'users' },
                ],
              },
            ],
          },
          {
            label: 'Shipping and notes',
            fields: [
              {
                type: 'row',
                fields: [
                  { name: 'trackingCarrier', label: 'Carrier', type: 'text', admin: { width: '33%' } },
                  { name: 'trackingNumber', label: 'Tracking number', type: 'text', admin: { width: '33%' } },
                  { name: 'trackingUrl', label: 'Tracking link', type: 'text', admin: { width: '33%' } },
                ],
              },
              internal({
                name: 'notes',
                type: 'array',
                labels: { singular: 'Note', plural: 'Notes' },
                fields: [
                  { name: 'note', type: 'textarea', required: true },
                  {
                    type: 'row',
                    fields: [
                      { name: 'customerVisible', label: 'Send to the customer', type: 'checkbox', defaultValue: false },
                      { name: 'date', type: 'date', admin: { readOnly: true } },
                      { name: 'author', type: 'text', admin: { readOnly: true } },
                      { name: 'sent', type: 'checkbox', defaultValue: false, admin: { hidden: true } },
                    ],
                  },
                ],
              }),
            ],
          },
        ],
      },
      { ...(customer as object), admin: { position: 'sidebar' } } as Field,
      { ...(customerEmail as object), index: true } as Field,
      { ...(amount as object), label: 'Total to pay', admin: { ...((amount as { admin?: object }).admin || {}), position: 'sidebar' } } as Field,
      { ...(currency as object), admin: { position: 'sidebar', readOnly: false } } as Field,
      {
        name: 'emailCustomer',
        label: 'Email the order to the customer when saved',
        type: 'checkbox',
        defaultValue: false,
        admin: { position: 'sidebar', description: 'For orders made by hand.' },
      },
      {
        type: 'row',
        admin: { position: 'sidebar' },
        fields: [
          { name: 'invoiceNumber', type: 'text', admin: { readOnly: true } },
          { name: 'invoiceDate', type: 'date', admin: { readOnly: true } },
        ],
      },
      {
        name: 'createdVia',
        type: 'select',
        defaultValue: 'admin',
        options: [
          { label: 'Checkout', value: 'checkout' },
          { label: 'By hand', value: 'admin' },
          { label: 'Import', value: 'import' },
          { label: 'Subscription renewal', value: 'renewal' },
        ],
        admin: { position: 'sidebar', readOnly: true },
      },
      { name: 'subscription', type: 'relationship', relationTo: 'subscriptions', index: true, admin: { position: 'sidebar', readOnly: true, condition: (d) => Boolean(d?.subscription) } },
      // The payment method the provider kept for renewals (administrators only).
      { name: 'savedPaymentMethod', type: 'json', access: { read: shopAdminField, update: shopAdminField }, admin: { disabled: true } },
      // What has already happened, so nothing runs twice.
      ...['stockReduced', 'couponsCounted', 'pointsAwarded', 'downloadsGranted', 'giftCardsIssued', 'salesCounted', 'balancesReturned', 'subscriptionsCreated', 'membershipsGranted'].map(
        (name) => ({ name, type: 'checkbox', defaultValue: false, admin: { hidden: true } }) as Field,
      ),
      {
        name: 'accessToken',
        type: 'text',
        index: true,
        admin: { hidden: true },
        access: { read: () => false, update: () => false },
        defaultValue: () => crypto.randomBytes(24).toString('hex'),
      },
      { name: 'abandonedCart', type: 'relationship', relationTo: 'carts', admin: { hidden: true } },
    ],
    hooks: {
      beforeChange: [orderBeforeChange],
      afterChange: [orderAfterChange],
    },
    timestamps: true,
  }
}
