import type { CollectionConfig, Config, Field, Plugin } from 'payload'
import { APIError } from 'payload'
import { ecommercePlugin } from '@payloadcms/plugin-ecommerce'

import { hasRole } from '@/access/roles'
import { customerId, isCustomer, isShopStaff, shopStaff, staffOrOwner } from './access'
import { gateAccess, hiddenWhenStoreOff, isStoreEnabled } from './enabled'
import { pluginCurrencies } from './currenciesConfig'
import { COUNTRY_OPTIONS } from './fields'
import { productsOverride, takeField } from './collections/products'
import { variantOptionsOverride, variantTypesOverride, variantsOverride } from './collections/variants'
import { ordersOverride } from './collections/orders'
import { paymentMethodField } from './payments/field'
import {
  Brands,
  CustomerGroups,
  CustomerUploads,
  ProductCategories,
  ProductFiles,
  ProductTags,
  SpecAttributes,
  SpecGroups,
  TaxClasses,
  TaxRates,
} from './collections/catalogue'
import {
  Coupons,
  Customers,
  DownloadGrants,
  GiftCards,
  OrderStatuses,
  ProductReviews,
  PurchaseOrders,
  ReturnRequests,
  RewardTransactions,
  ShippingZones,
  StockMovements,
  StoreEmails,
  Suppliers,
} from './collections/shop'
import { StoreSettings } from './settings'
import { MembershipPlans, Memberships, Subscriptions } from './subscriptions/collections'
import { storeEndpoints } from './endpoints'

/** The store's own collections (everything the plugin does not provide). */
const storeCollections: CollectionConfig[] = [
  Customers,
  ProductCategories,
  Brands,
  ProductTags,
  SpecGroups,
  SpecAttributes,
  CustomerGroups,
  TaxClasses,
  TaxRates,
  ProductFiles,
  CustomerUploads,
  StoreEmails,
  OrderStatuses,
  Coupons,
  GiftCards,
  RewardTransactions,
  ShippingZones,
  ProductReviews,
  StockMovements,
  Suppliers,
  PurchaseOrders,
  ReturnRequests,
  DownloadGrants,
  Subscriptions,
  MembershipPlans,
  Memberships,
]

/** Every collection that belongs to the store: hidden and locked while the Store switch is off. */
export const STORE_COLLECTIONS = [
  'products',
  'variants',
  'variantTypes',
  'variantOptions',
  'carts',
  'addresses',
  'orders',
  'transactions',
  ...storeCollections.map((c) => c.slug),
]

const cartsOverride = ({ defaultCollection }: { defaultCollection: CollectionConfig }): CollectionConfig => {
  const plugin = defaultCollection.fields
  const items = takeField(plugin, 'items') as Field & { fields: Field[] }
  const keep = ['secret', 'customer', 'purchasedAt', 'status'].map((n) => takeField(plugin, n)).filter(Boolean) as Field[]
  const subtotal = takeField(plugin, 'subtotal') as Field
  const currency = takeField(plugin, 'currency') as Field
  return {
    ...defaultCollection,
    labels: { singular: 'Basket', plural: 'Baskets' },
    // Baskets change only through /api/store/cart (prices always come from the server).
    access: { read: shopStaff, create: shopStaff, update: shopStaff, delete: shopStaff },
    endpoints: [],
    hooks: {},
    admin: {
      ...defaultCollection.admin,
      group: 'Store',
      hidden: hiddenWhenStoreOff,
      useAsTitle: 'customerEmail',
      defaultColumns: ['customerEmail', 'subtotal', 'status', 'updatedAt'],
      description: 'Baskets on the site. Ones left for a while get the abandoned basket email (Store settings > Emails).',
    },
    fields: [
      {
        ...(items as object),
        fields: [
          ...items.fields,
          { name: 'itemId', type: 'text', admin: { hidden: true } },
          { name: 'options', type: 'json' },
          { name: 'plan', type: 'text', admin: { description: 'Subscription schedule, e.g. 1:month.' } },
        ],
      } as Field,
      ...keep,
      { type: 'row', fields: [subtotal, currency] },
      { name: 'customerEmail', type: 'email', index: true },
      {
        name: 'checkout',
        type: 'json',
        admin: { description: 'Coupons, gift cards, address and shipping chosen so far.' },
      },
      { name: 'recoveryToken', type: 'text', index: true, admin: { hidden: true }, access: { read: () => false } },
      { name: 'reminderSentAt', type: 'date', admin: { readOnly: true } },
      { name: 'order', type: 'relationship', relationTo: 'orders', admin: { readOnly: true } },
    ],
  }
}

const transactionsOverride = ({ defaultCollection }: { defaultCollection: CollectionConfig }): CollectionConfig => ({
  ...defaultCollection,
  access: { read: shopStaff, create: shopStaff, update: shopStaff, delete: () => false },
  admin: { ...defaultCollection.admin, group: 'Store', hidden: hiddenWhenStoreOff, defaultColumns: ['createdAt', 'paymentMethod', 'kind', 'amount', 'status', 'order'] },
  fields: [
    ...defaultCollection.fields,
    {
      type: 'row',
      admin: { position: 'sidebar' },
      fields: [
        paymentMethodField(),
        {
          name: 'kind',
          type: 'select',
          defaultValue: 'payment',
          options: [
            { label: 'Payment', value: 'payment' },
            { label: 'Refund', value: 'refund' },
          ],
        },
      ],
    },
    { name: 'reference', label: 'Payment provider reference', type: 'text', admin: { position: 'sidebar' } },
  ],
})

const addressesOverride = ({ defaultCollection }: { defaultCollection: CollectionConfig }): CollectionConfig => ({
  ...defaultCollection,
  access: {
    read: staffOrOwner('customer'),
    update: staffOrOwner('customer'),
    delete: staffOrOwner('customer'),
    create: ({ req: { user } }) => isShopStaff(user) || isCustomer(user),
  },
  admin: { ...defaultCollection.admin, group: 'Store', hidden: true },
  fields: defaultCollection.fields.map((f) =>
    'name' in f && f.name === 'customer' ? ({ ...f, relationTo: 'customers', index: true } as Field) : f,
  ),
  hooks: {
    beforeChange: [
      // Customers can only save addresses for themselves.
      ({ data, req }) => {
        const id = customerId(req.user)
        if (id !== null) data.customer = id
        return data
      },
    ],
  },
})

const payloadPlugin = ecommercePlugin({
  access: {
    adminOnlyFieldAccess: ({ req: { user } }) => hasRole(user, 'admin', 'editor'),
    adminOrPublishedStatus: ({ req: { user } }) => (isShopStaff(user) ? true : { _status: { equals: 'published' } }),
    isAdmin: ({ req: { user } }) => isShopStaff(user),
    isAuthenticated: ({ req: { user } }) => Boolean(user),
    isCustomer: ({ req: { user } }) => isCustomer(user),
    customerOnlyFieldAccess: ({ req: { user } }) => isCustomer(user),
    isDocumentOwner: ({ req: { user } }) => {
      const id = customerId(user)
      return id !== null ? { customer: { equals: id } } : false
    },
    publicAccess: () => true,
  },
  customers: { slug: 'customers' },
  currencies: pluginCurrencies,
  inventory: { fieldName: 'inventory' },
  addresses: {
    supportedCountries: COUNTRY_OPTIONS,
    addressesCollectionOverride: addressesOverride,
  },
  products: {
    productsCollectionOverride: productsOverride,
    variants: {
      variantsCollectionOverride: variantsOverride,
      variantTypesCollectionOverride: variantTypesOverride,
      variantOptionsCollectionOverride: variantOptionsOverride,
    },
  },
  carts: { allowGuestCarts: true, cartsCollectionOverride: cartsOverride },
  orders: { ordersCollectionOverride: ordersOverride },
  transactions: { transactionsCollectionOverride: transactionsOverride },
  // Payments (Stripe, PayPal, bank transfer, cash on delivery) are handled by
  // /api/store/checkout, which also adds shipping, tax, coupons and gift cards.
  payments: { paymentMethods: [] },
})

/**
 * The online store: Payload's ecommerce plugin plus the store's own collections,
 * settings and endpoints. Everything is locked and hidden while the Store switch
 * (Site Settings > Features) is off.
 */
export const storePlugin: Plugin = async (incoming: Config): Promise<Config> => {
  const withStore: Config = {
    ...incoming,
    collections: [...(incoming.collections || []), ...storeCollections],
    globals: [...(incoming.globals || []), StoreSettings],
    endpoints: [...(incoming.endpoints || []), ...storeEndpoints],
  }
  const config = await payloadPlugin(withStore)
  const slugs = new Set(STORE_COLLECTIONS)
  config.collections = (config.collections || []).map((c) => {
    if (!slugs.has(c.slug)) return c
    const admin = { ...(c.admin || {}) }
    // Hidden ones (variants, attribute values, addresses) stay hidden; the rest follow the switch.
    if (admin.hidden !== true) admin.hidden = hiddenWhenStoreOff
    let next = { ...c, admin }
    if (c.slug === 'customers') {
      // Customer log in, password reset and the rest are closed while the store is off.
      next = {
        ...next,
        hooks: {
          ...next.hooks,
          beforeOperation: [
            ...(next.hooks?.beforeOperation || []),
            async ({ args, operation, req }) => {
              if (['login', 'forgotPassword', 'resetPassword', 'refresh', 'verifyEmail', 'unlock'].includes(operation) && !(await isStoreEnabled(req.payload))) {
                throw new APIError('Not found', 404)
              }
              // Customers log in only through the store (/api/store/account/*, checkout), which keeps
              // their login in its own cookie (src/store/customerAuth.ts). Payload's own routes would
              // put it in the admin's cookie and end the admin session, so they are refused.
              if (['login', 'resetPassword', 'refresh'].includes(operation) && !(req.context as { upCustomerAuth?: boolean })?.upCustomerAuth) {
                throw new APIError('Please log in on the shop’s My account page.', 403, null, true)
              }
              return args
            },
          ],
        },
      }
    }
    return gateAccess(next)
  })
  config.globals = (config.globals || []).map((g) => (g.slug === 'store-settings' ? gateAccess(g) : g))
  return config
}
