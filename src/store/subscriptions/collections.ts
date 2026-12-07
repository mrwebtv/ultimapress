/**
 * Subscriptions, membership plans and memberships (Store > Sales and Store > Marketing).
 */
import type { CollectionConfig, Field } from 'payload'

import { hiddenWhenStoreOff } from '../enabled'
import { shopAdmin, shopAdminField, shopStaff } from '../access'
import { internal } from '../fields'
import { paymentMethodField } from '../payments/field'
import { subscriptionBeforeChange } from './hooks'

export const SUBSCRIPTION_STATUSES = [
  { label: 'Active', value: 'active' },
  { label: 'Payment failed (retrying)', value: 'on_hold' },
  { label: 'Paused', value: 'paused' },
  { label: 'Cancels at the end of the period', value: 'pending_cancel' },
  { label: 'Cancelled', value: 'cancelled' },
  { label: 'Ended', value: 'expired' },
  { label: 'Waiting for the first payment', value: 'pending' },
]

const address = (name: string, label: string): Field => ({
  name,
  label,
  type: 'group',
  admin: { condition: (d) => Boolean(d?.[name]?.addressLine1) || name === 'billingAddress' },
  fields: [
    {
      type: 'row',
      fields: [
        { name: 'firstName', type: 'text', admin: { width: '50%' } },
        { name: 'lastName', type: 'text', admin: { width: '50%' } },
      ],
    },
    { name: 'company', type: 'text' },
    { name: 'addressLine1', label: 'Address', type: 'text' },
    { name: 'addressLine2', label: 'Address line 2', type: 'text' },
    {
      type: 'row',
      fields: [
        { name: 'city', type: 'text', admin: { width: '33%' } },
        { name: 'state', label: 'County / state', type: 'text', admin: { width: '33%' } },
        { name: 'postalCode', type: 'text', admin: { width: '33%' } },
      ],
    },
    {
      type: 'row',
      fields: [
        { name: 'country', type: 'text', maxLength: 2, admin: { width: '33%', description: 'Two-letter code, e.g. IE.' } },
        { name: 'phone', type: 'text', admin: { width: '33%' } },
      ],
    },
  ],
})

export const Subscriptions: CollectionConfig = {
  slug: 'subscriptions',
  labels: { singular: 'Subscription', plural: 'Subscriptions' },
  admin: {
    group: 'Store',
    hidden: hiddenWhenStoreOff,
    useAsTitle: 'title',
    defaultColumns: ['title', 'customerEmail', 'status', 'planLabel', 'nextPaymentAt', 'renewalTotal'],
    description: 'Created at checkout for products sold as subscriptions. Renewal orders are made automatically on the next payment date.',
  },
  access: { read: shopStaff, create: shopStaff, update: shopStaff, delete: shopAdmin },
  hooks: { beforeChange: [subscriptionBeforeChange] },
  fields: [
    { name: 'title', type: 'text', admin: { readOnly: true } },
    {
      type: 'tabs',
      tabs: [
        {
          label: 'Subscription',
          fields: [
            {
              type: 'row',
              fields: [
                { name: 'status', type: 'select', options: SUBSCRIPTION_STATUSES, defaultValue: 'pending', required: true, index: true, admin: { width: '33%' } },
                { name: 'nextPaymentAt', label: 'Next payment', type: 'date', index: true, admin: { width: '33%', date: { pickerAppearance: 'dayAndTime' } } },
                { name: 'endsAt', label: 'Ends on', type: 'date', admin: { width: '33%', description: 'Empty = until cancelled.' } },
              ],
            },
            {
              type: 'row',
              fields: [
                { name: 'every', label: 'Every', type: 'number', min: 1, max: 365, required: true, defaultValue: 1, admin: { width: '20%' } },
                {
                  name: 'unit',
                  type: 'select',
                  required: true,
                  defaultValue: 'month',
                  options: [
                    { label: 'Day(s)', value: 'day' },
                    { label: 'Week(s)', value: 'week' },
                    { label: 'Month(s)', value: 'month' },
                    { label: 'Year(s)', value: 'year' },
                  ],
                  admin: { width: '30%' },
                },
                { name: 'planLabel', label: 'Schedule', type: 'text', admin: { width: '50%', readOnly: true } },
              ],
            },
            {
              name: 'items',
              type: 'array',
              minRows: 1,
              admin: { description: 'What each renewal order contains. Prices come from the products on the day of each renewal, with the subscriber discount.' },
              fields: [
                {
                  type: 'row',
                  fields: [
                    { name: 'product', type: 'relationship', relationTo: 'products', required: true, admin: { width: '45%' } },
                    { name: 'variant', type: 'relationship', relationTo: 'variants', admin: { width: '35%' } },
                    { name: 'quantity', type: 'number', min: 1, max: 9999, defaultValue: 1, required: true, admin: { width: '20%' } },
                  ],
                },
                { name: 'title', type: 'text', admin: { readOnly: true } },
                { name: 'options', type: 'json', admin: { disabled: true } },
              ],
            },
            {
              type: 'row',
              fields: [
                { name: 'renewalTotal', label: 'Last renewal total', type: 'number', admin: { width: '33%', readOnly: true, description: 'In minor units (cents) of the currency.' } },
                { name: 'currency', type: 'text', maxLength: 3, admin: { width: '33%' } },
                { name: 'paymentsMade', label: 'Payments made', type: 'number', defaultValue: 0, admin: { width: '33%', readOnly: true } },
              ],
            },
            { name: 'paymentsLimit', label: 'Ends after (payments)', type: 'number', min: 0, admin: { description: 'Empty or 0 = until cancelled.' } },
          ],
        },
        {
          label: 'Customer and delivery',
          fields: [
            {
              type: 'row',
              fields: [
                { name: 'customer', type: 'relationship', relationTo: 'customers', required: true, index: true, admin: { width: '50%' } },
                { name: 'customerEmail', type: 'email', index: true, admin: { width: '50%' } },
              ],
            },
            address('billingAddress', 'Billing address'),
            address('shippingAddress', 'Delivery address'),
            {
              name: 'shippingRateId',
              label: 'Delivery option',
              type: 'text',
              admin: { description: 'Chosen at sign-up; each renewal uses the same delivery option.' },
            },
            { name: 'shippingTitle', label: 'Delivery', type: 'text', admin: { readOnly: true } },
          ],
        },
        {
          label: 'Payment',
          fields: [
            {
              type: 'row',
              fields: [
                paymentMethodField({ admin: { width: '50%' } }),
                {
                  name: 'renewal',
                  label: 'Renewals',
                  type: 'select',
                  defaultValue: 'automatic',
                  options: [
                    { label: 'Charged automatically', value: 'automatic' },
                    { label: 'Paid by the customer each time', value: 'manual' },
                  ],
                  admin: { width: '50%' },
                },
              ],
            },
            { name: 'paymentLabel', label: 'Saved payment method', type: 'text', admin: { readOnly: true } },
            // The provider's customer and payment method IDs: administrators only.
            { name: 'savedPayment', type: 'json', access: { read: shopAdminField, update: shopAdminField }, admin: { disabled: true } },
            {
              type: 'row',
              fields: [
                { name: 'failedAttempts', type: 'number', defaultValue: 0, admin: { width: '33%', readOnly: true } },
                { name: 'retryAt', label: 'Next try', type: 'date', admin: { width: '33%', readOnly: true, date: { pickerAppearance: 'dayAndTime' } } },
              ],
            },
            { name: 'lastError', type: 'text', admin: { readOnly: true } },
            { name: 'pendingOrder', label: 'Renewal order waiting for payment', type: 'relationship', relationTo: 'orders', admin: { readOnly: true } },
          ],
        },
        {
          label: 'Orders',
          fields: [
            { name: 'parentOrder', label: 'First order', type: 'relationship', relationTo: 'orders', admin: { readOnly: true } },
            {
              name: 'orders',
              label: 'Renewal orders',
              type: 'join',
              collection: 'orders',
              on: 'subscription',
              admin: { defaultColumns: ['orderNumber', 'status', 'amount', 'createdAt'] },
            },
          ],
        },
      ],
    },
    {
      type: 'row',
      admin: { position: 'sidebar' },
      fields: [
        { name: 'startedAt', label: 'Started', type: 'date', admin: { readOnly: true } },
        { name: 'trialEndsAt', label: 'Trial ends', type: 'date', admin: { readOnly: true } },
        { name: 'cancelledAt', label: 'Cancelled', type: 'date', admin: { readOnly: true } },
      ],
    },
    internal({ name: 'upcomingNoticeFor', type: 'date', admin: { hidden: true } }),
  ],
}

export const MembershipPlans: CollectionConfig = {
  slug: 'membership-plans',
  labels: { singular: 'Membership plan', plural: 'Membership plans' },
  admin: {
    group: 'Store',
    hidden: hiddenWhenStoreOff,
    useAsTitle: 'name',
    defaultColumns: ['name', 'lengthDays', 'updatedAt'],
    description:
      'Who can see members-only pages and posts. Customers join by buying a product that gives access (Product > Subscription), or you add them under Memberships.',
  },
  access: { read: shopStaff, create: shopStaff, update: shopStaff, delete: shopAdmin },
  fields: [
    { name: 'name', type: 'text', required: true },
    { name: 'description', type: 'textarea', admin: { description: 'Shown to customers in their account.' } },
    {
      name: 'joinUrl',
      label: 'Join page',
      type: 'text',
      admin: { description: 'Where "Become a member" goes on members-only content, e.g. /product/gold-membership.' },
      validate: (v: unknown) => !v || /^\/[^\s]*$|^https:\/\/[^\s]+$/.test(String(v)) || 'Use an address on this site (/…) or https://…',
    },
    {
      name: 'lengthDays',
      label: 'Access lasts (days)',
      type: 'number',
      min: 1,
      admin: { description: 'For one-off purchases. Empty = for good. Subscriptions give access while they are active.' },
    },
  ],
}

export const Memberships: CollectionConfig = {
  slug: 'memberships',
  labels: { singular: 'Membership', plural: 'Memberships' },
  admin: {
    group: 'Store',
    hidden: hiddenWhenStoreOff,
    defaultColumns: ['customerEmail', 'plan', 'status', 'endsAt', 'source'],
    description: 'Which customers can see members-only content. Added automatically from orders and subscriptions, or by hand.',
  },
  access: { read: shopStaff, create: shopStaff, update: shopStaff, delete: shopAdmin },
  hooks: {
    beforeChange: [
      async ({ data, req }) => {
        if (data.customer && !data.customerEmail) {
          const c = await req.payload
            .findByID({ collection: 'customers', id: (data.customer as { id?: number })?.id ?? (data.customer as number), depth: 0, overrideAccess: true, req })
            .catch(() => null)
          if (c?.email) data.customerEmail = c.email
        }
        return data
      },
    ],
  },
  fields: [
    {
      type: 'row',
      fields: [
        { name: 'customer', type: 'relationship', relationTo: 'customers', required: true, index: true, admin: { width: '50%' } },
        { name: 'plan', type: 'relationship', relationTo: 'membership-plans', required: true, index: true, admin: { width: '50%' } },
      ],
    },
    {
      type: 'row',
      fields: [
        {
          name: 'status',
          type: 'select',
          defaultValue: 'active',
          required: true,
          index: true,
          options: [
            { label: 'Active', value: 'active' },
            { label: 'Ended', value: 'ended' },
          ],
          admin: { width: '33%' },
        },
        { name: 'startsAt', label: 'Starts', type: 'date', admin: { width: '33%' } },
        { name: 'endsAt', label: 'Ends', type: 'date', index: true, admin: { width: '33%', description: 'Empty = no end date.' } },
      ],
    },
    {
      type: 'row',
      fields: [
        {
          name: 'source',
          type: 'select',
          defaultValue: 'manual',
          options: [
            { label: 'Added by hand', value: 'manual' },
            { label: 'Order', value: 'order' },
            { label: 'Subscription', value: 'subscription' },
          ],
          admin: { width: '33%', readOnly: true },
        },
        { name: 'order', type: 'relationship', relationTo: 'orders', admin: { width: '33%', readOnly: true } },
        { name: 'subscription', type: 'relationship', relationTo: 'subscriptions', index: true, admin: { width: '33%', readOnly: true } },
      ],
    },
    { name: 'customerEmail', type: 'email', admin: { readOnly: true } },
  ],
}
