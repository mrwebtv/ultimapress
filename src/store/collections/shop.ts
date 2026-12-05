import crypto from 'crypto'
import { useSecureCookies } from '@/utilities/secureCookies'
import type { CollectionConfig } from 'payload'
import { APIError } from 'payload'

import { hasRole } from '@/access/roles'
import { getServerSideURL } from '@/utilities/getURL'
import { hiddenWhenStoreOff } from '../enabled'
import { customerId, isCustomer, isShopStaff, shopAdmin, shopStaff, shopStaffField, staffOrOwner } from '../access'
import { COUNTRY_OPTIONS, internal, priceField } from '../fields'
import { EMAIL_DEFAULTS } from '../email/defaults'
import { STOCK_REASONS, adjustStock } from '../stock'
import { sendStoreEmail } from '../email/send'
import { refreshPath } from '../revalidate'

const idOf = (v: unknown) => (v && typeof v === 'object' ? (v as { id: number | string }).id : (v as number | string))

/** A random code people can type, e.g. for gift cards: XXXX-XXXX-XXXX-XXXX (no 0/O/1/I). */
export function randomCode(groups = 4) {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  const bytes = crypto.randomBytes(groups * 4)
  let out = ''
  for (let i = 0; i < bytes.length; i++) {
    if (i && i % 4 === 0) out += '-'
    out += alphabet[bytes[i] % alphabet.length]
  }
  return out
}

/** Shoppers. They log in on the website (never the admin) and see only their own things. */
export const Customers: CollectionConfig = {
  slug: 'customers',
  labels: { singular: 'Customer', plural: 'Customers' },
  admin: {
    group: 'Store',
    useAsTitle: 'email',
    hidden: hiddenWhenStoreOff,
    defaultColumns: ['email', 'name', 'group', 'rewardPoints', 'createdAt'],
    listSearchableFields: ['email', 'name', 'phone'],
  },
  auth: {
    maxLoginAttempts: 5,
    lockTime: 15 * 60 * 1000,
    tokenExpiration: 60 * 60 * 24 * 30,
    cookies: { sameSite: 'Lax', secure: useSecureCookies() },
    // Reset emails link to the shop, not the admin.
    forgotPassword: {
      generateEmailSubject: () => 'Reset your password',
      generateEmailHTML: (args) => {
        const token = (args as { token?: string } | undefined)?.token || ''
        return `<p>Choose a new password here (the link works for one hour):</p><p><a href="${getServerSideURL()}/account/reset?token=${encodeURIComponent(token)}">Reset my password</a></p>`
      },
    },
  },
  access: {
    // Customers can never open the admin.
    admin: () => false,
    // Accounts are made through /api/store/account/register (spam checks) or by staff.
    create: shopStaff,
    read: ({ req: { user } }) => {
      if (isShopStaff(user)) return true
      const id = customerId(user)
      return id !== null ? { id: { equals: id } } : false
    },
    update: ({ req: { user } }) => {
      if (isShopStaff(user)) return true
      const id = customerId(user)
      return id !== null ? { id: { equals: id } } : false
    },
    delete: shopAdmin,
    unlock: shopStaff,
  },
  fields: [
    {
      type: 'row',
      fields: [
        { name: 'name', type: 'text', maxLength: 120, admin: { width: '50%' } },
        { name: 'phone', type: 'text', maxLength: 40, admin: { width: '50%' } },
      ],
    },
    {
      name: 'group',
      label: 'Customer group',
      type: 'relationship',
      relationTo: 'customer-groups',
      access: { update: shopStaffField, create: shopStaffField },
      admin: { position: 'sidebar' },
    },
    {
      name: 'rewardPoints',
      label: 'Reward points',
      type: 'number',
      defaultValue: 0,
      access: { update: () => false, create: () => false },
      admin: { position: 'sidebar', readOnly: true, description: 'Change points under Store > Reward points.' },
    },
    { name: 'acceptsMarketing', label: 'Happy to get news and offers', type: 'checkbox', defaultValue: false },
    { name: 'wishlist', type: 'relationship', relationTo: 'products', hasMany: true },
    {
      name: 'addresses',
      type: 'join',
      collection: 'addresses',
      on: 'customer',
      admin: { allowCreate: true },
    },
    {
      name: 'orders',
      type: 'join',
      collection: 'orders',
      on: 'customer',
      admin: { allowCreate: false, defaultColumns: ['orderNumber', 'status', 'total', 'createdAt'] },
    },
    internal({ name: 'notes', label: 'Notes (staff only)', type: 'textarea' }),
  ],
  timestamps: true,
}

/** Store emails: every message the shop sends, editable. */
export const StoreEmails: CollectionConfig = {
  slug: 'store-emails',
  labels: { singular: 'Store email', plural: 'Store emails' },
  admin: {
    group: 'Store',
    useAsTitle: 'title',
    hidden: hiddenWhenStoreOff,
    defaultColumns: ['title', 'recipient', 'enabled'],
    description:
      'Change the wording of any shop email. Use placeholders like {{customer_name}}, {{order_number}}, {{order_total}}, {{order_summary}}, {{order_link}}, {{tracking}} and {{site_title}}.',
  },
  access: { read: shopStaff, create: shopAdmin, update: shopAdmin, delete: shopAdmin },
  fields: [
    { name: 'title', type: 'text', required: true },
    {
      type: 'row',
      fields: [
        {
          name: 'event',
          type: 'select',
          required: true,
          unique: true,
          options: EMAIL_DEFAULTS.map((d) => ({ label: d.title, value: d.event })),
          admin: { width: '50%' },
        },
        {
          name: 'recipient',
          type: 'select',
          defaultValue: 'customer',
          options: [
            { label: 'The customer', value: 'customer' },
            { label: 'You (the shop)', value: 'admin' },
          ],
          admin: { width: '25%', readOnly: true },
        },
        { name: 'enabled', type: 'checkbox', defaultValue: true, admin: { width: '25%', style: { alignSelf: 'flex-end' } } },
      ],
    },
    { name: 'subject', type: 'text', required: true },
    { name: 'heading', type: 'text', required: true },
    { name: 'body', type: 'textarea', required: true, admin: { rows: 14, description: 'A blank line starts a new paragraph.' } },
  ],
}

/** Custom order statuses, e.g. "Awaiting stock" or "Ready to collect". */
export const ORDER_STATUSES = [
  { label: 'Pending payment', value: 'pending' },
  { label: 'On hold', value: 'on_hold' },
  { label: 'Processing', value: 'processing' },
  { label: 'Shipped', value: 'shipped' },
  { label: 'Completed', value: 'completed' },
  { label: 'Cancelled', value: 'cancelled' },
  { label: 'Refunded', value: 'refunded' },
  { label: 'Failed', value: 'failed' },
] as const

export const OrderStatuses: CollectionConfig = {
  slug: 'order-statuses',
  labels: { singular: 'Order status', plural: 'Order statuses' },
  admin: {
    group: 'Store',
    useAsTitle: 'title',
    hidden: hiddenWhenStoreOff,
    description: 'Your own statuses, shown to customers instead of the built-in one they behave like.',
  },
  access: { read: shopStaff, create: shopAdmin, update: shopAdmin, delete: shopAdmin },
  fields: [
    { name: 'title', type: 'text', required: true },
    {
      name: 'behavesLike',
      type: 'select',
      required: true,
      defaultValue: 'processing',
      options: ORDER_STATUSES.map((s) => ({ ...s })),
      admin: { description: 'What the store does with orders in this status (stock, emails, reports).' },
    },
    { name: 'color', type: 'text', defaultValue: '#6366f1' },
    { name: 'notifyCustomer', label: 'Email the customer when an order gets this status', type: 'checkbox', defaultValue: false },
    { name: 'message', label: 'Email message', type: 'textarea', admin: { condition: (_, s) => Boolean(s?.notifyCustomer) } },
  ],
}

/** Coupons. */
export const Coupons: CollectionConfig = {
  slug: 'coupons',
  admin: {
    group: 'Store',
    useAsTitle: 'code',
    hidden: hiddenWhenStoreOff,
    defaultColumns: ['code', 'type', 'amount', 'usageCount', 'expiresAt', 'enabled'],
  },
  access: { read: shopStaff, create: shopStaff, update: shopStaff, delete: shopStaff },
  fields: [
    {
      type: 'row',
      fields: [
        {
          name: 'code',
          type: 'text',
          required: true,
          unique: true,
          index: true,
          admin: { width: '40%' },
          hooks: { beforeValidate: [({ value }) => (typeof value === 'string' ? value.trim().toUpperCase().replace(/\s+/g, '') : value)] },
        },
        {
          name: 'type',
          type: 'select',
          required: true,
          defaultValue: 'percent',
          options: [
            { label: 'Percentage off', value: 'percent' },
            { label: 'Fixed amount off the basket', value: 'fixed_cart' },
            { label: 'Fixed amount off each product', value: 'fixed_product' },
            { label: 'Free shipping', value: 'free_shipping' },
          ],
          admin: { width: '40%' },
        },
        { name: 'enabled', type: 'checkbox', defaultValue: true, admin: { width: '20%', style: { alignSelf: 'flex-end' } } },
      ],
    },
    {
      type: 'row',
      fields: [
        { name: 'amount', type: 'number', min: 0, admin: { width: '50%', step: 0.01, condition: (_, s) => s?.type !== 'free_shipping', description: '% or an amount in the store currency.' } },
        { name: 'freeShipping', label: 'Also gives free shipping', type: 'checkbox', defaultValue: false, admin: { width: '50%', style: { alignSelf: 'flex-end' } } },
      ],
    },
    { name: 'description', type: 'text', admin: { description: 'Only for you.' } },
    {
      type: 'collapsible',
      label: 'Rules',
      fields: [
        {
          type: 'row',
          fields: [
            priceField('minSpend', 'Minimum spend', { admin: { width: '50%' } }),
            priceField('maxSpend', 'Maximum spend', { admin: { width: '50%' } }),
          ],
        },
        { name: 'products', label: 'Only these products', type: 'relationship', relationTo: 'products', hasMany: true },
        { name: 'excludeProducts', label: 'Not these products', type: 'relationship', relationTo: 'products', hasMany: true },
        { name: 'categories', label: 'Only these categories', type: 'relationship', relationTo: 'product-categories', hasMany: true },
        { name: 'excludeCategories', label: 'Not these categories', type: 'relationship', relationTo: 'product-categories', hasMany: true },
        {
          type: 'row',
          fields: [
            { name: 'excludeSaleItems', label: 'Not for items on sale', type: 'checkbox', defaultValue: false },
            { name: 'individualUse', label: 'Cannot be combined with other coupons', type: 'checkbox', defaultValue: false },
          ],
        },
        { name: 'allowedEmails', label: 'Only for these emails', type: 'textarea', admin: { description: 'One per line. *@company.com for a whole domain.' } },
      ],
    },
    {
      type: 'collapsible',
      label: 'Dates and limits',
      fields: [
        {
          type: 'row',
          fields: [
            { name: 'startsAt', label: 'Starts', type: 'date', admin: { width: '50%', date: { pickerAppearance: 'dayAndTime' } } },
            { name: 'expiresAt', label: 'Expires', type: 'date', admin: { width: '50%', date: { pickerAppearance: 'dayAndTime' } } },
          ],
        },
        {
          type: 'row',
          fields: [
            { name: 'usageLimit', label: 'Can be used (times in total)', type: 'number', min: 1, admin: { width: '33%' } },
            { name: 'usageLimitPerCustomer', label: 'Per customer', type: 'number', min: 1, admin: { width: '33%' } },
            { name: 'usageCount', label: 'Used so far', type: 'number', defaultValue: 0, admin: { width: '33%', readOnly: true } },
          ],
        },
      ],
    },
  ],
}

/** Gift cards: a code with a balance customers spend at checkout. */
export const GiftCards: CollectionConfig = {
  slug: 'gift-cards',
  labels: { singular: 'Gift card', plural: 'Gift cards' },
  admin: { group: 'Store', useAsTitle: 'code', hidden: hiddenWhenStoreOff, defaultColumns: ['code', 'balance', 'initialAmount', 'recipientEmail', 'expiresAt', 'enabled'] },
  access: { read: shopStaff, create: shopStaff, update: shopStaff, delete: shopAdmin },
  fields: [
    {
      type: 'row',
      fields: [
        {
          name: 'code',
          type: 'text',
          unique: true,
          index: true,
          admin: { width: '50%', description: 'Leave empty to make one.' },
          hooks: { beforeValidate: [({ value }) => (typeof value === 'string' && value.trim() ? value.trim().toUpperCase() : randomCode())] },
        },
        { name: 'enabled', type: 'checkbox', defaultValue: true, admin: { width: '50%', style: { alignSelf: 'flex-end' } } },
      ],
    },
    {
      type: 'row',
      fields: [
        priceField('initialAmount', 'Amount', { required: true, admin: { width: '50%' } }),
        priceField('balance', 'Balance left', { admin: { width: '50%', description: 'Empty = the amount.' } }),
      ],
    },
    { name: 'expiresAt', label: 'Expires', type: 'date' },
    {
      type: 'row',
      fields: [
        { name: 'recipientEmail', label: 'Send to', type: 'email', admin: { width: '50%' } },
        { name: 'senderName', label: 'From', type: 'text', admin: { width: '50%' } },
      ],
    },
    { name: 'message', type: 'textarea' },
    { name: 'sendNow', label: 'Email the code to the recipient when saved', type: 'checkbox', defaultValue: false },
    { name: 'order', label: 'Bought in order', type: 'relationship', relationTo: 'orders', admin: { readOnly: true } },
    {
      name: 'usage',
      label: 'History',
      type: 'array',
      admin: { readOnly: true, initCollapsed: true, description: 'Spent (−) and given back (+), in the store currency.' },
      fields: [
        { name: 'note', type: 'text' },
        { name: 'amount', type: 'number' },
        { name: 'date', type: 'date' },
      ],
    },
  ],
  hooks: {
    beforeChange: [
      ({ data, operation }) => {
        if (operation === 'create' && (data.balance === undefined || data.balance === null)) data.balance = data.initialAmount
        return data
      },
    ],
    afterChange: [
      async ({ doc, req, context }) => {
        if (!doc.sendNow || context.giftCardSent || !doc.recipientEmail) return doc
        const { formatMoney } = await import('../engine/money')
        const { getStoreSettings } = await import('../settings')
        const s = await getStoreSettings(req.payload)
        await sendStoreEmail(req.payload, 'gift_card', {
          to: doc.recipientEmail,
          vars: {
            gift_code: doc.code,
            gift_amount: formatMoney(Math.round((doc.balance ?? doc.initialAmount) * 100), s.baseCurrency),
            gift_from: doc.senderName || 'Someone',
            gift_message: doc.message || '',
          },
          req,
        })
        await req.payload.update({ collection: 'gift-cards', id: doc.id, data: { sendNow: false }, overrideAccess: true, req, context: { giftCardSent: true } })
        return doc
      },
    ],
  },
}

/** Reward points history. The customer's balance is the sum. */
export const RewardTransactions: CollectionConfig = {
  slug: 'reward-transactions',
  labels: { singular: 'Reward points change', plural: 'Reward points' },
  admin: { group: 'Store', useAsTitle: 'reason', hidden: hiddenWhenStoreOff, defaultColumns: ['customer', 'points', 'reason', 'createdAt'] },
  access: { read: staffOrOwner('customer'), create: shopStaff, update: () => false, delete: shopAdmin },
  fields: [
    { name: 'customer', type: 'relationship', relationTo: 'customers', required: true, index: true },
    { name: 'points', type: 'number', required: true, admin: { description: 'Negative to take points away.' } },
    { name: 'reason', type: 'text', required: true, defaultValue: 'Adjusted by the shop' },
    { name: 'order', type: 'relationship', relationTo: 'orders' },
  ],
  hooks: {
    afterChange: [
      async ({ doc, req }) => {
        const customer = idOf(doc.customer)
        const all = await req.payload.find({
          collection: 'reward-transactions',
          where: { customer: { equals: customer } },
          pagination: false,
          depth: 0,
          select: { points: true },
          overrideAccess: true,
          req,
        })
        const balance = (all.docs as { points?: number }[]).reduce((s, d) => s + (d.points || 0), 0)
        await req.payload.update({ collection: 'customers', id: customer, data: { rewardPoints: balance }, overrideAccess: true, req })
        return doc
      },
    ],
  },
}

/** Shipping zones with their methods. */
export const ShippingZones: CollectionConfig = {
  slug: 'shipping-zones',
  labels: { singular: 'Shipping zone', plural: 'Shipping zones' },
  admin: {
    group: 'Store',
    useAsTitle: 'name',
    hidden: hiddenWhenStoreOff,
    defaultColumns: ['name', 'countries', 'order'],
    description: 'Customers get the first zone that matches their address. A zone with no countries covers everywhere else.',
  },
  access: { read: shopStaff, create: shopAdmin, update: shopAdmin, delete: shopAdmin },
  fields: [
    {
      type: 'row',
      fields: [
        { name: 'name', type: 'text', required: true, admin: { width: '70%' } },
        { name: 'order', type: 'number', defaultValue: 0, admin: { width: '30%' } },
      ],
    },
    { name: 'countries', type: 'select', hasMany: true, options: COUNTRY_OPTIONS },
    { name: 'regions', type: 'textarea', admin: { description: 'Optional, one per line as COUNTRY:REGION, e.g. US:CA.' } },
    { name: 'postcodes', type: 'textarea', admin: { description: 'Optional, one per line. * for a prefix, 1000...1999 for a range.' } },
    {
      name: 'methods',
      type: 'array',
      labels: { singular: 'Shipping method', plural: 'Shipping methods' },
      fields: [
        {
          type: 'row',
          fields: [
            { name: 'title', type: 'text', required: true, admin: { width: '40%' } },
            {
              name: 'type',
              type: 'select',
              required: true,
              defaultValue: 'flat',
              options: [
                { label: 'Flat rate', value: 'flat' },
                { label: 'Free shipping', value: 'free' },
                { label: 'By weight', value: 'weight' },
                { label: 'Per item', value: 'per_item' },
                { label: 'Local pickup', value: 'pickup' },
              ],
              admin: { width: '30%' },
            },
            { name: 'enabled', type: 'checkbox', defaultValue: true, admin: { width: '15%', style: { alignSelf: 'flex-end' } } },
            { name: 'taxable', type: 'checkbox', defaultValue: true, admin: { width: '15%', style: { alignSelf: 'flex-end' } } },
          ],
        },
        {
          name: 'priceIncludesTax',
          label: 'Delivery price includes VAT',
          type: 'checkbox',
          // Starts as the store's own setting (Store settings > prices include tax).
          defaultValue: (async ({ req }: { req: { payload: import('payload').Payload } }) => {
            const { getStoreSettings } = await import('../settings')
            return (await getStoreSettings(req.payload)).pricesIncludeTax !== false
          }) as never,
          admin: {
            condition: (_, s) => s?.type !== 'free' && s?.taxable !== false,
            description: 'Ticked: the cost above already includes VAT, so it is charged as entered and the VAT is shown inside it. Not ticked: VAT is added to the cost.',
          },
        },
        {
          type: 'row',
          fields: [
            priceField('cost', 'Cost', { admin: { width: '33%', condition: (_, s) => s?.type !== 'free', description: 'Per item and by weight: added once as a handling fee.' } }),
            priceField('perItemCost', 'Cost per item', { admin: { width: '33%', condition: (_, s) => s?.type === 'per_item' } }),
            priceField('minAmount', 'Free from', { admin: { width: '33%', condition: (_, s) => s?.type === 'free', description: 'Empty = always free.' } }),
          ],
        },
        { name: 'requiresCoupon', label: 'Only with a free shipping coupon', type: 'checkbox', defaultValue: false, admin: { condition: (_, s) => s?.type === 'free' } },
        {
          name: 'weightRates',
          label: 'Weight bands',
          type: 'array',
          admin: { condition: (_, s) => s?.type === 'weight', description: 'Smallest first. Heavier than the last band uses the last price.' },
          fields: [
            {
              type: 'row',
              fields: [
                { name: 'upTo', label: 'Up to (weight)', type: 'number', required: true, min: 0, admin: { width: '50%', step: 0.001 } },
                priceField('cost', 'Cost', { required: true, admin: { width: '50%' } }),
              ],
            },
          ],
        },
        { name: 'pickupAddress', label: 'Pickup address', type: 'textarea', admin: { condition: (_, s) => s?.type === 'pickup' } },
      ],
    },
  ],
}

/** Product reviews, approved by the shop before they show. */
export const ProductReviews: CollectionConfig = {
  slug: 'product-reviews',
  labels: { singular: 'Review', plural: 'Reviews' },
  admin: { group: 'Store', useAsTitle: 'title', hidden: hiddenWhenStoreOff, defaultColumns: ['title', 'product', 'rating', 'status', 'createdAt'] },
  // Created only through /api/store/reviews (honeypot, Turnstile and rate limits).
  access: {
    read: ({ req: { user } }) => (isShopStaff(user) ? true : { status: { equals: 'approved' } }),
    create: shopStaff,
    update: shopStaff,
    delete: shopStaff,
  },
  fields: [
    { name: 'product', type: 'relationship', relationTo: 'products', required: true, index: true },
    {
      type: 'row',
      fields: [
        { name: 'rating', type: 'number', required: true, min: 1, max: 5, admin: { width: '30%' } },
        {
          name: 'status',
          type: 'select',
          defaultValue: 'pending',
          index: true,
          options: [
            { label: 'Waiting for approval', value: 'pending' },
            { label: 'Approved', value: 'approved' },
            { label: 'Rejected', value: 'rejected' },
          ],
          admin: { width: '40%' },
        },
        { name: 'verified', label: 'Verified buyer', type: 'checkbox', defaultValue: false, admin: { width: '30%', readOnly: true, style: { alignSelf: 'flex-end' } } },
      ],
    },
    { name: 'title', type: 'text', maxLength: 120 },
    { name: 'body', label: 'Review', type: 'textarea', required: true, maxLength: 5000 },
    { name: 'photos', type: 'upload', relationTo: 'customer-uploads', hasMany: true, maxRows: 4 },
    {
      type: 'row',
      fields: [
        { name: 'authorName', label: 'Name', type: 'text', required: true, maxLength: 80, admin: { width: '50%' } },
        internal({ name: 'authorEmail', label: 'Email', type: 'email', admin: { width: '50%' } }),
      ],
    },
    { name: 'customer', type: 'relationship', relationTo: 'customers', admin: { readOnly: true } },
    { name: 'reply', label: 'Your reply', type: 'textarea', admin: { description: 'Shown under the review.' } },
  ],
  hooks: {
    afterChange: [
      async ({ doc, previousDoc, req }) => {
        if (doc.status === previousDoc?.status && doc.rating === previousDoc?.rating) return doc
        const product = idOf(doc.product)
        const approved = await req.payload.find({
          collection: 'product-reviews',
          where: { and: [{ product: { equals: product } }, { status: { equals: 'approved' } }] },
          pagination: false,
          depth: 0,
          select: { rating: true },
          overrideAccess: true,
          req,
        })
        const ratings = (approved.docs as { rating?: number }[]).map((d) => d.rating || 0)
        const avg = ratings.length ? Math.round((ratings.reduce((s, r) => s + r, 0) / ratings.length) * 10) / 10 : 0
        await req.payload.update({
          collection: 'products',
          id: product,
          data: { ratingAverage: avg, ratingCount: ratings.length },
          overrideAccess: true,
          req,
          context: { skipProductSummary: true },
        })
        // Photos of approved reviews may be shown on the site.
        for (const p of (doc.photos || []) as unknown[]) {
          await req.payload
            .update({ collection: 'customer-uploads', id: idOf(p), data: { approved: doc.status === 'approved' }, overrideAccess: true, req })
            .catch(() => null)
        }
        const slug = (await req.payload.findByID({ collection: 'products', id: product, depth: 0, overrideAccess: true, req }).catch(() => null))?.slug
        if (slug && !req.context?.disableRevalidate) refreshPath(`/product/${slug}`)
        return doc
      },
    ],
  },
}

/** Stock history: every change and why. */
export const StockMovements: CollectionConfig = {
  slug: 'stock-movements',
  labels: { singular: 'Stock change', plural: 'Stock history' },
  admin: {
    group: 'Store',
    useAsTitle: 'reason',
    hidden: hiddenWhenStoreOff,
    defaultColumns: ['createdAt', 'product', 'variant', 'change', 'stockAfter', 'reason', 'order'],
    description: 'Every change to stock and why. Written by the store; change stock on the product itself.',
  },
  access: { read: shopStaff, create: () => false, update: () => false, delete: shopAdmin },
  fields: [
    { name: 'product', type: 'relationship', relationTo: 'products', index: true },
    { name: 'variant', type: 'relationship', relationTo: 'variants', index: true },
    {
      type: 'row',
      fields: [
        { name: 'change', type: 'number', required: true, admin: { width: '33%' } },
        { name: 'stockAfter', label: 'Stock after', type: 'number', admin: { width: '33%' } },
        { name: 'reason', type: 'select', required: true, options: STOCK_REASONS, index: true, admin: { width: '33%' } },
      ],
    },
    { name: 'order', type: 'relationship', relationTo: 'orders' },
    { name: 'purchaseOrder', type: 'relationship', relationTo: 'purchase-orders' },
    { name: 'returnRequest', type: 'relationship', relationTo: 'return-requests' },
    { name: 'user', label: 'Changed by', type: 'relationship', relationTo: 'users' },
    { name: 'note', type: 'text' },
  ],
}

export const Suppliers: CollectionConfig = {
  slug: 'suppliers',
  admin: { group: 'Store', useAsTitle: 'name', hidden: hiddenWhenStoreOff, defaultColumns: ['name', 'contactName', 'email', 'phone'] },
  access: { read: shopStaff, create: shopStaff, update: shopStaff, delete: shopStaff },
  fields: [
    { name: 'name', type: 'text', required: true },
    {
      type: 'row',
      fields: [
        { name: 'contactName', type: 'text', admin: { width: '33%' } },
        { name: 'email', type: 'email', admin: { width: '33%' } },
        { name: 'phone', type: 'text', admin: { width: '33%' } },
      ],
    },
    { name: 'address', type: 'textarea' },
    { name: 'leadTimeDays', label: 'Delivery time (days)', type: 'number', min: 0 },
    { name: 'notes', type: 'textarea' },
  ],
}

/** Purchase orders: when a delivery is received, the stock goes up. */
export const PurchaseOrders: CollectionConfig = {
  slug: 'purchase-orders',
  labels: { singular: 'Purchase order', plural: 'Purchase orders' },
  admin: {
    group: 'Store',
    useAsTitle: 'number',
    hidden: hiddenWhenStoreOff,
    defaultColumns: ['number', 'supplier', 'status', 'expectedAt', 'createdAt'],
    description: 'Fill in "Received" on each line (or set the status to Received) and the stock goes up.',
  },
  access: { read: shopStaff, create: shopStaff, update: shopStaff, delete: shopAdmin },
  fields: [
    {
      type: 'row',
      fields: [
        { name: 'number', type: 'text', admin: { width: '33%', description: 'Leave empty to number it.' } },
        { name: 'supplier', type: 'relationship', relationTo: 'suppliers', required: true, admin: { width: '33%' } },
        {
          name: 'status',
          type: 'select',
          defaultValue: 'draft',
          options: [
            { label: 'Draft', value: 'draft' },
            { label: 'Ordered', value: 'ordered' },
            { label: 'Partly received', value: 'partial' },
            { label: 'Received', value: 'received' },
            { label: 'Cancelled', value: 'cancelled' },
          ],
          admin: { width: '33%' },
        },
      ],
    },
    { name: 'expectedAt', label: 'Expected', type: 'date' },
    {
      name: 'items',
      type: 'array',
      required: true,
      fields: [
        {
          type: 'row',
          fields: [
            { name: 'product', type: 'relationship', relationTo: 'products', required: true, admin: { width: '30%' } },
            { name: 'variant', type: 'relationship', relationTo: 'variants', admin: { width: '20%' } },
            { name: 'quantity', label: 'Ordered', type: 'number', required: true, min: 1, admin: { width: '15%' } },
            { name: 'received', type: 'number', defaultValue: 0, min: 0, admin: { width: '15%' } },
            priceField('unitCost', 'Cost each', { admin: { width: '20%' } }),
          ],
        },
        { name: 'stockAdded', type: 'number', defaultValue: 0, admin: { hidden: true } },
      ],
    },
    { name: 'notes', type: 'textarea' },
  ],
  hooks: {
    beforeChange: [
      async ({ data, operation, req }) => {
        if (operation === 'create' && !data.number) {
          const { totalDocs } = await req.payload.count({ collection: 'purchase-orders', overrideAccess: true, req })
          data.number = `PO-${String(totalDocs + 1).padStart(5, '0')}`
        }
        const items = (data.items || []) as { quantity?: number; received?: number }[]
        if (data.status === 'received') for (const i of items) if (!i.received) i.received = i.quantity
        if (items.length && data.status !== 'cancelled' && data.status !== 'draft') {
          const all = items.every((i) => (i.received || 0) >= (i.quantity || 0))
          const some = items.some((i) => (i.received || 0) > 0)
          if (all) data.status = 'received'
          else if (some) data.status = 'partial'
        }
        return data
      },
    ],
    afterChange: [
      async ({ doc, req, context }) => {
        if (context.poStock) return doc
        let changed = false
        const items = ((doc.items || []) as Record<string, unknown>[]).map((i) => ({ ...i }))
        for (const item of items) {
          const toAdd = Number(item.received || 0) - Number(item.stockAdded || 0)
          if (toAdd === 0) continue
          await adjustStock(req.payload, {
            product: idOf(item.product),
            variant: item.variant ? idOf(item.variant) : null,
            change: toAdd,
            reason: 'purchase_order',
            purchaseOrder: doc.id,
            force: true,
            req,
          })
          item.stockAdded = Number(item.received || 0)
          changed = true
        }
        if (changed) {
          await req.payload.update({ collection: 'purchase-orders', id: doc.id, data: { items } as never, overrideAccess: true, req, context: { poStock: true } })
        }
        return doc
      },
    ],
  },
}

/** Returns: customers ask from their account, the shop approves. */
export const ReturnRequests: CollectionConfig = {
  slug: 'return-requests',
  labels: { singular: 'Return', plural: 'Returns' },
  admin: { group: 'Store', useAsTitle: 'number', hidden: hiddenWhenStoreOff, defaultColumns: ['number', 'order', 'customer', 'status', 'createdAt'] },
  access: { read: staffOrOwner('customer'), create: shopStaff, update: shopStaff, delete: shopAdmin },
  fields: [
    {
      type: 'row',
      fields: [
        { name: 'number', type: 'text', admin: { width: '33%', readOnly: true } },
        { name: 'order', type: 'relationship', relationTo: 'orders', required: true, admin: { width: '33%' } },
        {
          name: 'status',
          type: 'select',
          defaultValue: 'requested',
          index: true,
          options: [
            { label: 'Requested', value: 'requested' },
            { label: 'Approved', value: 'approved' },
            { label: 'Rejected', value: 'rejected' },
            { label: 'Received', value: 'received' },
            { label: 'Refunded', value: 'refunded' },
          ],
          admin: { width: '33%' },
        },
      ],
    },
    { name: 'customer', type: 'relationship', relationTo: 'customers', admin: { readOnly: true } },
    {
      name: 'items',
      type: 'array',
      fields: [
        {
          type: 'row',
          fields: [
            { name: 'itemId', type: 'text', admin: { hidden: true } },
            { name: 'title', type: 'text', admin: { width: '60%', readOnly: true } },
            { name: 'quantity', type: 'number', min: 1, admin: { width: '20%' } },
            { name: 'restock', label: 'Back in stock', type: 'checkbox', defaultValue: true, admin: { width: '20%', style: { alignSelf: 'flex-end' } } },
          ],
        },
      ],
    },
    { name: 'reason', type: 'textarea', admin: { readOnly: true } },
    { name: 'response', label: 'Message to the customer', type: 'textarea', admin: { description: 'Sent with the approved or rejected email.' } },
    { name: 'restocked', type: 'checkbox', defaultValue: false, admin: { hidden: true } },
  ],
  hooks: {
    beforeChange: [
      async ({ data, operation, req }) => {
        if (operation === 'create' && !data.number) {
          const { totalDocs } = await req.payload.count({ collection: 'return-requests', overrideAccess: true, req })
          data.number = `R-${String(totalDocs + 1).padStart(5, '0')}`
        }
        return data
      },
    ],
    afterChange: [
      async ({ doc, previousDoc, operation, req, context }) => {
        if (operation !== 'update' || doc.status === previousDoc?.status || context.returnHandled) return doc
        const order = (await req.payload.findByID({ collection: 'orders', id: idOf(doc.order), depth: 0, overrideAccess: true, req }).catch(() => null)) as Record<string, unknown> | null
        if (!order) return doc
        const vars = {
          customer_name: String((order.billingAddress as { firstName?: string } | undefined)?.firstName || order.customerName || ''),
          order_number: String(order.orderNumber || order.id),
          note: String(doc.response || ''),
        }
        if (doc.status === 'approved' || doc.status === 'rejected') {
          await sendStoreEmail(req.payload, doc.status === 'approved' ? 'return_approved' : 'return_rejected', {
            to: String(order.customerEmail || ''),
            vars,
            req,
          })
        }
        if ((doc.status === 'received' || doc.status === 'refunded') && !doc.restocked) {
          const lines = (order.items || []) as Record<string, unknown>[]
          for (const item of (doc.items || []) as { itemId?: string; quantity?: number; restock?: boolean }[]) {
            if (!item.restock) continue
            const line = lines.find((l) => l.id === item.itemId)
            if (!line?.product) continue
            await adjustStock(req.payload, {
              product: idOf(line.product),
              variant: line.variant ? idOf(line.variant) : null,
              change: Math.max(0, item.quantity || 0),
              reason: 'return',
              order: order.id as number,
              returnRequest: doc.id,
              req,
            })
          }
          await req.payload.update({ collection: 'return-requests', id: doc.id, data: { restocked: true }, overrideAccess: true, req, context: { returnHandled: true } })
        }
        return doc
      },
    ],
  },
}

/** Download links for digital products bought in an order. */
export const DownloadGrants: CollectionConfig = {
  slug: 'download-grants',
  labels: { singular: 'Download', plural: 'Downloads' },
  admin: { group: 'Store', useAsTitle: 'name', hidden: hiddenWhenStoreOff, defaultColumns: ['name', 'customerEmail', 'downloadCount', 'downloadLimit', 'expiresAt'] },
  access: { read: staffOrOwner('customer'), create: shopStaff, update: shopStaff, delete: shopStaff },
  fields: [
    { name: 'name', type: 'text', required: true },
    { name: 'order', type: 'relationship', relationTo: 'orders', required: true, index: true },
    { name: 'product', type: 'relationship', relationTo: 'products' },
    { name: 'file', type: 'relationship', relationTo: 'product-files', required: true },
    { name: 'customer', type: 'relationship', relationTo: 'customers', index: true },
    { name: 'customerEmail', type: 'email' },
    {
      name: 'token',
      type: 'text',
      unique: true,
      index: true,
      admin: { hidden: true },
      access: { read: ({ req: { user } }) => isShopStaff(user) || isCustomer(user) },
    },
    {
      type: 'row',
      fields: [
        { name: 'downloadCount', type: 'number', defaultValue: 0, admin: { width: '33%' } },
        { name: 'downloadLimit', type: 'number', admin: { width: '33%', description: 'Empty = unlimited.' } },
        { name: 'expiresAt', type: 'date', admin: { width: '33%' } },
      ],
    },
  ],
}

/** Staff check, used by hooks below and endpoints. */
export const staffOnly = (user: unknown) => {
  if (!hasRole(user as object, 'admin', 'editor')) throw new APIError('Not allowed', 403)
}
