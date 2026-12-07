import type { GlobalConfig, Payload } from 'payload'

import { hiddenWhenStoreOff } from './enabled'
import { refreshTag } from './revalidate'
import { shopAdmin, shopAdminField, shopStaff } from './access'
import { COUNTRY_OPTIONS, CURRENCY_OPTIONS, priceField } from './fields'
import { CURRENCIES, currencyInfo, type CurrencyInfo } from './engine/money'

/** Store settings: the shop's equivalent of WooCommerce > Settings. Administrators only. */
export const StoreSettings: GlobalConfig = {
  slug: 'store-settings',
  label: 'Store settings',
  admin: { group: 'Store', hidden: hiddenWhenStoreOff },
  access: { read: shopStaff, update: shopAdmin },
  fields: [
    {
      type: 'tabs',
      tabs: [
        {
          label: 'General',
          fields: [
            {
              type: 'row',
              fields: [
                { name: 'shopTitle', label: 'Shop page title', type: 'text', defaultValue: 'Shop', admin: { width: '50%' } },
                { name: 'productsPerPage', type: 'number', defaultValue: 24, min: 4, max: 96, admin: { width: '50%' } },
              ],
            },
            { name: 'shopIntro', label: 'Shop page introduction', type: 'textarea' },
            {
              type: 'row',
              fields: [
                {
                  name: 'baseCurrency',
                  label: 'Store currency',
                  type: 'select',
                  defaultValue: 'EUR',
                  required: true,
                  options: CURRENCY_OPTIONS,
                  admin: { width: '50%', description: 'All prices in the admin are in this currency.' },
                },
                {
                  name: 'storeCountry',
                  label: 'Store country',
                  type: 'select',
                  defaultValue: 'IE',
                  options: COUNTRY_OPTIONS,
                  admin: { width: '50%' },
                },
              ],
            },
            {
              name: 'currencies',
              label: 'Other currencies customers can pick',
              type: 'array',
              admin: { description: 'Prices are converted with the rate you set: 1 unit of the store currency = rate.' },
              fields: [
                {
                  type: 'row',
                  fields: [
                    { name: 'code', type: 'select', required: true, options: CURRENCY_OPTIONS, admin: { width: '40%' } },
                    { name: 'rate', type: 'number', required: true, min: 0.000001, admin: { width: '40%', step: 0.0001 } },
                    { name: 'enabled', type: 'checkbox', defaultValue: true, admin: { width: '20%', style: { alignSelf: 'flex-end' } } },
                  ],
                },
              ],
            },
            {
              name: 'sellToCountries',
              label: 'Sell to',
              type: 'select',
              hasMany: true,
              options: COUNTRY_OPTIONS,
              admin: { description: 'Empty = every country.' },
            },
            {
              type: 'textarea',
              name: 'storeAddress',
              label: 'Store address',
              admin: { description: 'Shown on invoices and packing slips.' },
            },
            {
              type: 'row',
              fields: [
                {
                  name: 'weightUnit',
                  type: 'select',
                  defaultValue: 'kg',
                  options: ['kg', 'g', 'lb', 'oz'].map((v) => ({ label: v, value: v })),
                  admin: { width: '50%' },
                },
                {
                  name: 'dimensionUnit',
                  type: 'select',
                  defaultValue: 'cm',
                  options: ['cm', 'm', 'mm', 'in'].map((v) => ({ label: v, value: v })),
                  admin: { width: '50%' },
                },
              ],
            },
            {
              type: 'row',
              fields: [
                { name: 'enableReviews', label: 'Product reviews', type: 'checkbox', defaultValue: true },
                { name: 'reviewsVerifiedOnly', label: 'Only customers who bought it can review', type: 'checkbox', defaultValue: false },
                { name: 'enableWishlist', label: 'Wishlist', type: 'checkbox', defaultValue: true },
                { name: 'enableCompare', label: 'Compare', type: 'checkbox', defaultValue: true },
              ],
            },
          ],
        },
        {
          label: 'Checkout',
          fields: [
            {
              type: 'row',
              fields: [
                { name: 'guestCheckout', label: 'Allow checkout without an account', type: 'checkbox', defaultValue: true },
                { name: 'allowRegistration', label: 'Customers can create an account', type: 'checkbox', defaultValue: true },
                { name: 'orderNotes', label: 'Ask for order notes', type: 'checkbox', defaultValue: true },
              ],
            },
            priceField('minimumOrder', 'Minimum order amount', { admin: { description: 'Optional. The basket must reach this (after discounts) to check out.' } }),
            {
              name: 'termsPage',
              label: 'Terms and conditions page',
              type: 'relationship',
              relationTo: 'pages',
              admin: { description: 'When set, customers must tick "I agree to the terms" to order.' },
            },
            { name: 'thankYouText', label: 'Message after ordering', type: 'textarea', defaultValue: 'Thank you. Your order has been received.' },
            {
              type: 'row',
              fields: [
                { name: 'orderNumberPrefix', type: 'text', defaultValue: '', admin: { width: '50%', description: 'e.g. SHOP-' } },
                { name: 'nextOrderNumber', type: 'number', defaultValue: 1001, min: 1, admin: { width: '50%' } },
              ],
            },
          ],
        },
        {
          label: 'Payments',
          description: 'Keys are stored here and only administrators can see them.',
          fields: [
            {
              type: 'collapsible',
              label: 'Stripe (cards, Apple Pay, Google Pay)',
              fields: [
                { name: 'stripeEnabled', label: 'Accept cards with Stripe', type: 'checkbox', defaultValue: false },
                { name: 'stripeTitle', label: 'Name at checkout', type: 'text', defaultValue: 'Card' },
                {
                  name: 'stripeSecretKey',
                  label: 'Secret key',
                  type: 'text',
                  access: { read: shopAdminField },
                  admin: { components: { Field: '@/components/admin/SecretField#SecretField' }, description: 'From Stripe > Developers > API keys (sk_live_… or sk_test_…).' },
                },
                {
                  name: 'stripeWebhookSecret',
                  label: 'Webhook signing secret',
                  type: 'text',
                  access: { read: shopAdminField },
                  admin: {
                    components: { Field: '@/components/admin/SecretField#SecretField' },
                    description: 'Add a webhook in Stripe to https://your-site/api/store/payments/stripe/webhook for checkout.session.completed and charge.refunded, then paste its whsec_… secret.',
                  },
                },
              ],
            },
            {
              type: 'collapsible',
              label: 'PayPal',
              fields: [
                { name: 'paypalEnabled', label: 'Accept PayPal', type: 'checkbox', defaultValue: false },
                { name: 'paypalTitle', label: 'Name at checkout', type: 'text', defaultValue: 'PayPal' },
                { name: 'paypalSandbox', label: 'Test mode (sandbox)', type: 'checkbox', defaultValue: true },
                { name: 'paypalClientId', label: 'Client ID', type: 'text', access: { read: shopAdminField } },
                {
                  name: 'paypalSecret',
                  label: 'Secret',
                  type: 'text',
                  access: { read: shopAdminField },
                  admin: { components: { Field: '@/components/admin/SecretField#SecretField' } },
                },
              ],
            },
            {
              type: 'collapsible',
              label: 'Bank transfer',
              fields: [
                { name: 'bankEnabled', label: 'Accept bank transfers', type: 'checkbox', defaultValue: false },
                { name: 'bankTitle', label: 'Name at checkout', type: 'text', defaultValue: 'Bank transfer' },
                {
                  name: 'bankInstructions',
                  type: 'textarea',
                  defaultValue: 'Please pay into the account below and use your order number as the reference. We send your order once the money arrives.',
                },
                { name: 'bankDetails', label: 'Account details', type: 'textarea', admin: { description: 'Account name, IBAN, BIC… shown on the order confirmation.' } },
              ],
            },
            {
              type: 'collapsible',
              label: 'Cash on delivery',
              fields: [
                { name: 'codEnabled', label: 'Accept cash on delivery', type: 'checkbox', defaultValue: false },
                { name: 'codTitle', label: 'Name at checkout', type: 'text', defaultValue: 'Cash on delivery' },
                { name: 'codInstructions', type: 'textarea', defaultValue: 'Pay in cash when your order arrives.' },
                priceField('codFee', 'Extra fee'),
              ],
            },
          ],
        },
        {
          label: 'Subscriptions',
          description: 'Products are sold as subscriptions from their Subscription tab. Renewals are charged with Stripe (cards and other saved methods) or paid by the customer each time (bank transfer, cash on delivery).',
          fields: [
            {
              name: 'subscriptionReminderDays',
              label: 'Remind customers before each order (days)',
              type: 'number',
              min: 0,
              max: 30,
              defaultValue: 3,
              admin: { description: 'An email with a link to skip or change the order. 0 = no reminder.' },
            },
          ],
        },
        {
          label: 'Tax',
          fields: [
            { name: 'enableTax', label: 'Charge tax', type: 'checkbox', defaultValue: true },
            {
              name: 'pricesIncludeTax',
              label: 'The prices I enter include tax',
              type: 'checkbox',
              defaultValue: true,
              admin: { description: 'Usual in Europe (VAT included). Untick to add tax at checkout.' },
            },
            {
              type: 'row',
              fields: [
                {
                  name: 'displayPrices',
                  label: 'Show prices in the shop',
                  type: 'select',
                  defaultValue: 'incl',
                  options: [
                    { label: 'Including tax', value: 'incl' },
                    { label: 'Excluding tax', value: 'excl' },
                  ],
                  admin: { width: '50%' },
                },
                {
                  name: 'taxBasedOn',
                  label: 'Work out tax from',
                  type: 'select',
                  defaultValue: 'shipping',
                  options: [
                    { label: 'The delivery address', value: 'shipping' },
                    { label: 'The billing address', value: 'billing' },
                    { label: 'The store address', value: 'store' },
                  ],
                  admin: { width: '50%' },
                },
              ],
            },
            { name: 'taxSuffix', label: 'Text after prices', type: 'text', defaultValue: 'incl. VAT', admin: { description: 'e.g. "incl. VAT" or "+ tax". Leave empty for none.' } },
          ],
        },
        {
          label: 'Stock',
          fields: [
            {
              type: 'row',
              fields: [
                { name: 'lowStockThreshold', label: 'Low stock alert at', type: 'number', defaultValue: 2, min: 0, admin: { width: '50%' } },
                { name: 'showStockCount', label: 'Show "Only 3 left" on product pages', type: 'checkbox', defaultValue: true, admin: { width: '50%' } },
              ],
            },
            { name: 'hideOutOfStock', label: 'Hide out of stock products in the shop', type: 'checkbox', defaultValue: false },
          ],
        },
        {
          label: 'Emails',
          description: 'Each email can be edited under Store > Emails.',
          fields: [
            {
              type: 'row',
              fields: [
                { name: 'notifyEmail', label: 'Send shop notifications to', type: 'email', admin: { width: '50%', description: 'New orders, low stock, returns. Empty = the site’s email.' } },
                { name: 'emailFooter', type: 'text', admin: { width: '50%' } },
              ],
            },
            {
              type: 'row',
              fields: [
                { name: 'abandonedCartEmails', label: 'Send abandoned basket emails', type: 'checkbox', defaultValue: false },
                { name: 'abandonedCartHours', label: 'After (hours)', type: 'number', defaultValue: 4, min: 1, max: 168 },
              ],
            },
          ],
        },
        {
          label: 'Invoices',
          fields: [
            { name: 'invoiceCompany', label: 'Company name', type: 'text' },
            { name: 'vatNumber', label: 'VAT number', type: 'text' },
            {
              type: 'row',
              fields: [
                { name: 'invoicePrefix', type: 'text', defaultValue: 'INV-', admin: { width: '50%' } },
                { name: 'nextInvoiceNumber', type: 'number', defaultValue: 1, min: 1, admin: { width: '50%' } },
              ],
            },
            { name: 'invoiceFooter', type: 'textarea', admin: { description: 'e.g. payment terms or company registration number.' } },
            { name: 'attachInvoice', label: 'Attach the PDF invoice to the order confirmation email', type: 'checkbox', defaultValue: true },
          ],
        },
        {
          label: 'Rewards',
          fields: [
            { name: 'rewardsEnabled', label: 'Reward points', type: 'checkbox', defaultValue: false },
            {
              type: 'row',
              fields: [
                { name: 'pointsPerUnit', label: 'Points earned per 1 spent', type: 'number', defaultValue: 1, min: 0, admin: { width: '33%' } },
                { name: 'pointValue', label: 'Value of 1 point', type: 'number', defaultValue: 0.01, min: 0, admin: { width: '33%', step: 0.001, description: 'In the store currency.' } },
                { name: 'minPointsToRedeem', label: 'Minimum points to spend', type: 'number', defaultValue: 100, min: 0, admin: { width: '33%' } },
              ],
            },
            { name: 'signupPoints', label: 'Points for creating an account', type: 'number', defaultValue: 0, min: 0 },
          ],
        },
      ],
    },
  ],
  hooks: {
    afterChange: [
      ({ doc, req: { context } }) => {
        forgetStoreSettings()
        if (!context.disableRevalidate) refreshTag('store-catalogue')
        return doc
      },
    ],
  },
}

export type StoreSettingsData = {
  shopTitle?: string | null
  shopIntro?: string | null
  productsPerPage?: number | null
  baseCurrency?: string | null
  storeCountry?: string | null
  currencies?: { code: string; rate: number; enabled?: boolean | null }[] | null
  sellToCountries?: string[] | null
  storeAddress?: string | null
  weightUnit?: string | null
  dimensionUnit?: string | null
  enableReviews?: boolean | null
  reviewsVerifiedOnly?: boolean | null
  enableWishlist?: boolean | null
  enableCompare?: boolean | null
  guestCheckout?: boolean | null
  allowRegistration?: boolean | null
  orderNotes?: boolean | null
  minimumOrder?: number | null
  termsPage?: unknown
  thankYouText?: string | null
  orderNumberPrefix?: string | null
  nextOrderNumber?: number | null
  stripeEnabled?: boolean | null
  stripeTitle?: string | null
  stripeSecretKey?: string | null
  stripeWebhookSecret?: string | null
  paypalEnabled?: boolean | null
  paypalTitle?: string | null
  paypalSandbox?: boolean | null
  paypalClientId?: string | null
  paypalSecret?: string | null
  bankEnabled?: boolean | null
  bankTitle?: string | null
  bankInstructions?: string | null
  bankDetails?: string | null
  codEnabled?: boolean | null
  codTitle?: string | null
  codInstructions?: string | null
  codFee?: number | null
  subscriptionReminderDays?: number | null
  enableTax?: boolean | null
  pricesIncludeTax?: boolean | null
  displayPrices?: 'incl' | 'excl' | null
  taxBasedOn?: 'shipping' | 'billing' | 'store' | null
  taxSuffix?: string | null
  lowStockThreshold?: number | null
  showStockCount?: boolean | null
  hideOutOfStock?: boolean | null
  notifyEmail?: string | null
  emailFooter?: string | null
  abandonedCartEmails?: boolean | null
  abandonedCartHours?: number | null
  invoiceCompany?: string | null
  vatNumber?: string | null
  invoicePrefix?: string | null
  nextInvoiceNumber?: number | null
  invoiceFooter?: string | null
  attachInvoice?: boolean | null
  rewardsEnabled?: boolean | null
  pointsPerUnit?: number | null
  pointValue?: number | null
  minPointsToRedeem?: number | null
  signupPoints?: number | null
}

const g = globalThis as unknown as { __upStoreSettings?: { at: number; value: StoreSettingsData } }

export function forgetStoreSettings() {
  g.__upStoreSettings = undefined
}

/** Store settings with defaults, cached for a few seconds. Includes the keys: server only. */
export async function getStoreSettings(payload: Payload): Promise<StoreSettingsData> {
  if (g.__upStoreSettings && Date.now() - g.__upStoreSettings.at < 10_000) return g.__upStoreSettings.value
  let value: StoreSettingsData = {}
  try {
    value = (await payload.findGlobal({ slug: 'store-settings', depth: 0, overrideAccess: true })) as StoreSettingsData
  } catch {
    value = {}
  }
  g.__upStoreSettings = { at: Date.now(), value }
  return value
}

/** The currencies customers can choose: the store currency first, with rate 1. */
export function storeCurrencies(s: StoreSettingsData): (CurrencyInfo & { rate: number })[] {
  const base = currencyInfo(s.baseCurrency || 'EUR')
  const out = [{ ...base, rate: 1 }]
  for (const c of s.currencies || []) {
    if (c.enabled === false || !c.code || !(c.rate > 0) || c.code === base.code) continue
    const info = CURRENCIES.find((x) => x.code === c.code)
    if (info && !out.some((o) => o.code === info.code)) out.push({ ...info, rate: c.rate })
  }
  return out
}

/** The settings safe to send to a browser (no keys). */
export function publicStoreSettings(s: StoreSettingsData) {
  return {
    shopTitle: s.shopTitle || 'Shop',
    currencies: storeCurrencies(s),
    baseCurrency: currencyInfo(s.baseCurrency || 'EUR').code,
    guestCheckout: s.guestCheckout !== false,
    allowRegistration: s.allowRegistration !== false,
    orderNotes: s.orderNotes !== false,
    enableReviews: s.enableReviews !== false,
    enableWishlist: s.enableWishlist !== false,
    enableCompare: s.enableCompare !== false,
    displayPrices: s.displayPrices || 'incl',
    pricesIncludeTax: s.pricesIncludeTax !== false,
    taxSuffix: s.taxSuffix ?? '',
    rewardsEnabled: Boolean(s.rewardsEnabled),
    weightUnit: s.weightUnit || 'kg',
    /** Filled in by /api/store/config from the payment connectors (src/store/payments). */
    payments: {} as Record<string, string>,
  }
}

export type PublicStoreSettings = ReturnType<typeof publicStoreSettings>
