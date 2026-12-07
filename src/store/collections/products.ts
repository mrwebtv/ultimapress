import type { CollectionConfig, Field, Payload, PayloadRequest, Tab } from 'payload'
import { slugField } from 'payload'
import {
  BlocksFeature,
  FixedToolbarFeature,
  HeadingFeature,
  HorizontalRuleFeature,
  InlineToolbarFeature,
  lexicalEditor,
} from '@payloadcms/richtext-lexical'

import { MediaBlock } from '@/blocks/MediaBlock/config'
import { hiddenWhenStoreOff } from '../enabled'
import { shopStaff, staffOrPublished } from '../access'
import { internal, priceField, seoTab } from '../fields'
import { logInventoryChange } from '../stock'
import { refreshPath, refreshTag, skipRefresh } from '../revalidate'

export const PRODUCT_TYPES = [
  { label: 'Simple product', value: 'simple' },
  { label: 'Variable product (sizes, colours…)', value: 'variable' },
  { label: 'Grouped product (a set of other products)', value: 'grouped' },
  { label: 'Digital download', value: 'digital' },
  { label: 'Bundle (several products sold together)', value: 'bundle' },
  { label: 'External / affiliate (links to another shop)', value: 'external' },
]

const is =
  (...types: string[]) =>
  (data: Record<string, unknown>) =>
    types.includes(String(data?.productType || 'simple'))

/** Flattens the plugin's fields so individual ones can be picked out by name. */
export function takeField(fields: Field[], name: string): Field | undefined {
  for (const f of fields) {
    if ('name' in f && f.name === name) return f
    if ('fields' in f && Array.isArray(f.fields)) {
      const inner = takeField(f.fields as Field[], name)
      if (inner) return inner
    }
    if (f.type === 'tabs') for (const t of f.tabs) {
      const inner = takeField(t.fields, name)
      if (inner) return inner
    }
  }
  return undefined
}

export const stockFields = (opts: { variant?: boolean } = {}): Field[] => [
  {
    type: 'row',
    fields: [
      { name: 'sku', label: 'SKU', type: 'text', index: true, admin: { width: '33%' } },
      { name: 'barcode', label: 'Barcode (GTIN, EAN, UPC, ISBN)', type: 'text', index: true, admin: { width: '33%' } },
      {
        name: 'manageStock',
        label: 'Track stock',
        type: 'checkbox',
        defaultValue: !opts.variant,
        admin: { width: '33%', style: { alignSelf: 'flex-end' } },
      },
    ],
  },
  {
    type: 'row',
    fields: [
      {
        name: 'backorders',
        label: 'When out of stock',
        type: 'select',
        defaultValue: 'no',
        options: [
          { label: 'Stop selling', value: 'no' },
          { label: 'Allow backorders, tell the customer', value: 'notify' },
          { label: 'Allow backorders', value: 'yes' },
        ],
        admin: { width: '50%' },
      },
      {
        name: 'lowStockThreshold',
        label: 'Low stock alert at',
        type: 'number',
        min: 0,
        admin: { width: '50%', description: 'Empty uses the store default.' },
      },
    ],
  },
  {
    type: 'row',
    fields: [
      { name: 'weight', type: 'number', min: 0, admin: { width: '25%', step: 0.001, description: 'In the store weight unit.' } },
      { name: 'length', type: 'number', min: 0, admin: { width: '25%', step: 0.1 } },
      { name: 'width', type: 'number', min: 0, admin: { width: '25%', step: 0.1 } },
      { name: 'height', type: 'number', min: 0, admin: { width: '25%', step: 0.1 } },
    ],
  },
]

export const saleFields = (): Field[] => [
  {
    type: 'row',
    fields: [
      priceField('price', 'Regular price', { admin: { width: '50%', description: 'In your store currency, e.g. 19.99.' } }),
      priceField('salePrice', 'Sale price', { admin: { width: '50%', description: 'Optional.' } }),
    ],
  },
  {
    type: 'row',
    fields: [
      { name: 'saleStart', label: 'Sale starts', type: 'date', admin: { width: '50%', date: { pickerAppearance: 'dayAndTime' } } },
      { name: 'saleEnd', label: 'Sale ends', type: 'date', admin: { width: '50%', date: { pickerAppearance: 'dayAndTime' } } },
    ],
  },
]

const description = lexicalEditor({
  features: ({ rootFeatures }) => [
    ...rootFeatures,
    HeadingFeature({ enabledHeadingSizes: ['h2', 'h3', 'h4'] }),
    BlocksFeature({ blocks: [MediaBlock] }),
    FixedToolbarFeature(),
    InlineToolbarFeature(),
    HorizontalRuleFeature(),
  ],
})

type Doc = Record<string, unknown>

const activePrice = (row: Doc, fallback: number) => {
  const base = typeof row.price === 'number' ? row.price : fallback
  const sale = row.salePrice
  const now = Date.now()
  const s = row.saleStart ? new Date(row.saleStart as string).getTime() : -Infinity
  const e = row.saleEnd ? new Date(row.saleEnd as string).getTime() : Infinity
  return typeof sale === 'number' && sale < base && now >= s && now <= e ? sale : base
}

/**
 * The summary fields used by the shop listing (price range, in stock, attribute values
 * for filters). Worked out on save so the shop stays fast with tens of thousands of products.
 */
export async function productSummary(payload: Payload, product: Doc, req?: PayloadRequest): Promise<Doc> {
  const data: Doc = {}
  const own = typeof product.price === 'number' ? product.price : 0
  if (product.productType === 'variable' && product.id !== undefined) {
    const { docs } = await payload.find({
      collection: 'variants',
      where: { product: { equals: product.id } },
      depth: 0,
      limit: 2000,
      pagination: false,
      overrideAccess: true,
      draft: true,
      req,
    })
    const live = (docs as unknown as Doc[]).filter((v) => v.enabled !== false && v._status !== 'draft')
    const prices = live.map((v) => activePrice(v, own))
    data.priceFrom = prices.length ? Math.min(...prices) : own
    data.priceTo = prices.length ? Math.max(...prices) : own
    data.inStock = live.some((v) => !v.manageStock || (v.inventory as number) > 0 || (v.backorders && v.backorders !== 'no'))
    const optionIds = new Set<number | string>()
    for (const v of live) for (const o of (v.options as (number | string | { id: number | string })[]) || [])
      optionIds.add(typeof o === 'object' ? o.id : o)
    data.filterOptions = [...optionIds]
  } else {
    const price = activePrice(product, own)
    data.priceFrom = price
    data.priceTo = price
    data.inStock =
      product.productType === 'external' ||
      product.productType === 'grouped' ||
      !product.manageStock ||
      (product.inventory as number) > 0 ||
      Boolean(product.backorders && product.backorders !== 'no')
    data.filterOptions = []
    if (product.productType === 'grouped') {
      const ids = ((product.groupedProducts as unknown[]) || []).map((v) => (v && typeof v === 'object' ? (v as unknown as Doc).id : v))
      if (ids.length) {
        const { docs } = await payload.find({ collection: 'products', where: { id: { in: ids } }, depth: 0, limit: 100, overrideAccess: true, req })
        const prices = (docs as unknown as Doc[]).map((d) => Number(d.priceFrom ?? d.price ?? 0))
        if (prices.length) {
          data.priceFrom = Math.min(...prices)
          data.priceTo = Math.max(...prices)
        }
      }
    }
  }
  return data
}

/** Saves the summary again, e.g. after a variation changed. */
export async function refreshProductSummary(payload: Payload, productId: number | string, req?: PayloadRequest) {
  const product = (await payload
    .findByID({ collection: 'products', id: productId, depth: 0, draft: true, overrideAccess: true, req })
    .catch(() => null)) as unknown as Doc | null
  if (!product) return
  const data = await productSummary(payload, product, req)
  await payload
    .update({
      collection: 'products',
      id: productId,
      data,
      depth: 0,
      overrideAccess: true,
      req,
      context: { skipProductSummary: true },
      draft: product._status === 'draft',
    })
    .catch((err) => payload.logger.error({ err }, 'Could not update the product summary'))
}

/**
 * The products collection: the ecommerce plugin's collection (inventory, variant types,
 * variants and drafts) with everything a full store needs on top.
 */
export const productsOverride = ({ defaultCollection }: { defaultCollection: CollectionConfig }): CollectionConfig => {
  const plugin = defaultCollection.fields
  const inventory = takeField(plugin, 'inventory') as Field
  const enableVariants = takeField(plugin, 'enableVariants') as Field
  const variantTypes = takeField(plugin, 'variantTypes') as Field
  const variants = takeField(plugin, 'variants') as Field

  const generalTab: Tab = {
    label: 'Product',
    fields: [
      {
        name: 'productType',
        label: 'Product type',
        type: 'select',
        required: true,
        defaultValue: 'simple',
        index: true,
        options: PRODUCT_TYPES,
      },
      { name: 'shortDescription', type: 'textarea', admin: { description: 'Shown next to the photos and in the shop.' } },
      { name: 'gallery', label: 'Photos', type: 'upload', relationTo: 'media', hasMany: true, admin: { description: 'The first photo is the main one.' } },
      { name: 'description', type: 'richText', editor: description },
      ...saleFields().map((f) => ({ ...f, admin: { ...(f.admin || {}), condition: (d: Record<string, unknown>) => !is('grouped')(d) } }) as Field),
      {
        name: 'taxClass',
        label: 'Tax class',
        type: 'text',
        defaultValue: 'standard',
        admin: { description: 'The key of a tax class (Store > Tax classes), e.g. standard or reduced.' },
      },
      { name: 'externalUrl', label: 'Product address in the other shop', type: 'text', admin: { condition: is('external') } },
      { name: 'externalButtonText', label: 'Button text', type: 'text', defaultValue: 'Buy now', admin: { condition: is('external') } },
      {
        name: 'groupedProducts',
        label: 'Products in this group',
        type: 'relationship',
        relationTo: 'products',
        hasMany: true,
        admin: { condition: is('grouped'), description: 'Customers choose how many of each to buy.' },
      },
      {
        name: 'bundleItems',
        label: 'Products in this bundle',
        type: 'array',
        admin: { condition: is('bundle'), description: 'Sold together for the price above. Stock comes from each product.' },
        fields: [
          {
            type: 'row',
            fields: [
              { name: 'product', type: 'relationship', relationTo: 'products', required: true, admin: { width: '50%' } },
              { name: 'variant', type: 'relationship', relationTo: 'variants', admin: { width: '30%' } },
              { name: 'quantity', type: 'number', defaultValue: 1, min: 1, required: true, admin: { width: '20%' } },
            ],
          },
        ],
      },
      {
        name: 'isGiftCard',
        label: 'This product is a gift card',
        type: 'checkbox',
        defaultValue: false,
        admin: {
          condition: is('simple', 'digital'),
          description: 'When paid, a gift card for the price is created and emailed to the customer (or the recipient they enter).',
        },
      },
    ],
  }

  const variationsTab: Tab = {
    label: 'Variations',
    description:
      'Pick the attributes (Store > Attributes), save, then generate every combination in one click. Each variation has its own SKU, price, stock, weight and photos.',
    admin: { condition: is('variable') },
    fields: [
      { ...(enableVariants as object), admin: { hidden: true } } as Field,
      {
        ...(variantTypes as object),
        label: 'Attributes used for variations',
        admin: { condition: is('variable') },
      } as Field,
      {
        name: 'generateVariants',
        type: 'ui',
        admin: {
          condition: is('variable'),
          components: { Field: '@/components/admin/Store/GenerateVariants#GenerateVariants' },
        },
      },
      { ...(variants as object), label: 'Variations', admin: { ...((variants as { admin?: object }).admin || {}), condition: is('variable') } } as Field,
    ],
  }

  const stockTab: Tab = {
    label: 'Stock and shipping',
    fields: [
      ...stockFields(),
      { ...(inventory as object), label: 'Stock', min: undefined, admin: { description: 'For variable products, stock is set on each variation.' } } as Field,
      {
        type: 'row',
        fields: [
          { name: 'minQty', label: 'Minimum quantity', type: 'number', min: 1, admin: { width: '50%' } },
          { name: 'maxQty', label: 'Maximum quantity', type: 'number', min: 1, admin: { width: '50%' } },
        ],
      },
      { name: 'supplier', type: 'relationship', relationTo: 'suppliers', admin: { description: 'Used when you create purchase orders.' } },
      priceField('costPrice', 'Cost price', { admin: { description: 'What you pay for one. Used for the stock value report.' } }),
    ],
  }

  const optionsTab: Tab = {
    label: 'Extra options',
    description: 'Questions for the customer, e.g. engraving text or gift wrap, each with an optional extra price.',
    fields: [
      {
        name: 'customOptions',
        label: 'Options',
        type: 'array',
        labels: { singular: 'Option', plural: 'Options' },
        fields: [
          {
            type: 'row',
            fields: [
              { name: 'label', type: 'text', required: true, admin: { width: '40%' } },
              {
                name: 'type',
                type: 'select',
                required: true,
                defaultValue: 'text',
                options: [
                  { label: 'Text', value: 'text' },
                  { label: 'Long text', value: 'textarea' },
                  { label: 'Dropdown', value: 'select' },
                  { label: 'Checkbox', value: 'checkbox' },
                  { label: 'Date', value: 'date' },
                  { label: 'File upload', value: 'file' },
                ],
                admin: { width: '25%' },
              },
              priceField('extraPrice', 'Extra price', { admin: { width: '20%' } }),
              { name: 'required', type: 'checkbox', defaultValue: false, admin: { width: '15%', style: { alignSelf: 'flex-end' } } },
            ],
          },
          { name: 'maxLength', label: 'Maximum characters', type: 'number', min: 1, admin: { condition: (_, s) => s?.type === 'text' || s?.type === 'textarea' } },
          {
            name: 'choices',
            type: 'array',
            admin: { condition: (_, s) => s?.type === 'select' },
            fields: [
              {
                type: 'row',
                fields: [
                  { name: 'label', type: 'text', required: true, admin: { width: '60%' } },
                  priceField('extraPrice', 'Extra price', { admin: { width: '40%' } }),
                ],
              },
            ],
          },
        ],
      },
    ],
  }

  const pricingTab: Tab = {
    label: 'Price rules',
    fields: [
      {
        name: 'tierPrices',
        label: 'Quantity discounts',
        type: 'array',
        labels: { singular: 'Quantity discount', plural: 'Quantity discounts' },
        admin: { description: 'e.g. 10% off when buying 10 or more.' },
        fields: [
          {
            type: 'row',
            fields: [
              { name: 'minQty', label: 'From quantity', type: 'number', required: true, min: 2, admin: { width: '33%' } },
              {
                name: 'type',
                type: 'select',
                defaultValue: 'percent',
                required: true,
                options: [
                  { label: '% off', value: 'percent' },
                  { label: 'Price per item', value: 'fixed' },
                ],
                admin: { width: '33%' },
              },
              { name: 'value', type: 'number', required: true, min: 0, admin: { width: '33%', step: 0.01 } },
            ],
          },
        ],
      },
      {
        name: 'groupPrices',
        label: 'Prices for customer groups',
        type: 'array',
        admin: { description: 'e.g. a wholesale price. Customers in the group pay this instead of the regular price.' },
        fields: [
          {
            type: 'row',
            fields: [
              { name: 'group', type: 'relationship', relationTo: 'customer-groups', required: true, admin: { width: '60%' } },
              priceField('price', 'Price', { required: true, admin: { width: '40%' } }),
            ],
          },
        ],
      },
    ],
  }

  const downloadsTab: Tab = {
    label: 'Downloads',
    admin: { condition: is('digital') },
    fields: [
      {
        name: 'downloads',
        type: 'array',
        fields: [
          {
            type: 'row',
            fields: [
              { name: 'name', type: 'text', required: true, admin: { width: '50%' } },
              { name: 'file', type: 'upload', relationTo: 'product-files', required: true, admin: { width: '50%' } },
            ],
          },
        ],
      },
      {
        type: 'row',
        fields: [
          { name: 'downloadLimit', label: 'Download limit', type: 'number', min: 1, admin: { width: '50%', description: 'Empty = unlimited.' } },
          { name: 'downloadExpiryDays', label: 'Link expires after (days)', type: 'number', min: 1, admin: { width: '50%', description: 'Empty = never.' } },
        ],
      },
    ],
  }

  const subscriptionTab: Tab = {
    label: 'Subscription',
    admin: { condition: (data) => ['simple', 'variable', 'digital', undefined, null, ''].includes(data?.productType) },
    description: 'Sell this product as a subscription: delivered or charged again on a schedule until the customer cancels.',
    fields: [
      {
        name: 'subscription',
        type: 'group',
        label: false,
        fields: [
          {
            name: 'mode',
            label: 'Sold as',
            type: 'radio',
            defaultValue: 'none',
            options: [
              { label: 'One-off purchase only', value: 'none' },
              { label: 'Subscription only (memberships, boxes, software…)', value: 'only' },
              { label: 'One-off or Subscribe & Save (the customer chooses)', value: 'optional' },
            ],
          },
          {
            name: 'plans',
            label: 'How often',
            type: 'array',
            labels: { singular: 'Schedule', plural: 'Schedules' },
            admin: {
              condition: (_, s) => s?.mode === 'only' || s?.mode === 'optional',
              description: 'The customer picks one. Empty = every month.',
              initCollapsed: false,
            },
            maxRows: 8,
            fields: [
              {
                type: 'row',
                fields: [
                  { name: 'every', label: 'Every', type: 'number', min: 1, max: 365, defaultValue: 1, required: true, admin: { width: '30%' } },
                  {
                    name: 'unit',
                    type: 'select',
                    defaultValue: 'month',
                    required: true,
                    options: [
                      { label: 'Day(s)', value: 'day' },
                      { label: 'Week(s)', value: 'week' },
                      { label: 'Month(s)', value: 'month' },
                      { label: 'Year(s)', value: 'year' },
                    ],
                    admin: { width: '40%' },
                  },
                ],
              },
            ],
          },
          {
            type: 'row',
            admin: { condition: (_, s) => s?.mode === 'only' || s?.mode === 'optional' },
            fields: [
              {
                name: 'discountPercent',
                label: 'Subscriber discount (%)',
                type: 'number',
                min: 0,
                max: 90,
                admin: { width: '33%', description: 'Off every subscription order, e.g. 10.' },
              },
              {
                name: 'length',
                label: 'Ends after (payments)',
                type: 'number',
                min: 1,
                admin: { width: '33%', description: 'Empty = until the customer cancels.' },
              },
            ],
          },
          {
            type: 'row',
            admin: { condition: (_, s) => s?.mode === 'only' },
            fields: [
              { name: 'trialDays', label: 'Free trial (days)', type: 'number', min: 0, max: 365, admin: { width: '33%', description: 'Empty = no trial.' } },
              priceField('signUpFee', 'Sign-up fee', { admin: { width: '33%', description: 'Charged once, with the first order.' } }),
            ],
          },
          {
            name: 'membershipPlans',
            label: 'Gives access to',
            type: 'relationship',
            relationTo: 'membership-plans',
            hasMany: true,
            admin: {
              description:
                'Members-only pages and posts for these membership plans open while the customer has this product (for subscriptions: while the subscription is active).',
            },
          },
        ],
      },
    ],
  }

  const linkedTab: Tab = {
    label: 'Linked products',
    fields: [
      { name: 'relatedProducts', label: 'Related products', type: 'relationship', relationTo: 'products', hasMany: true, admin: { description: 'Empty: products from the same category are shown.' } },
      { name: 'upsells', label: 'Upsells', type: 'relationship', relationTo: 'products', hasMany: true, admin: { description: 'Better or pricier alternatives, shown on the product page.' } },
      { name: 'crossSells', label: 'Cross-sells', type: 'relationship', relationTo: 'products', hasMany: true, admin: { description: 'Shown in the basket.' } },
    ],
  }

  const specsTab: Tab = {
    label: 'Specifications',
    fields: [
      {
        name: 'specs',
        label: 'Specifications',
        type: 'array',
        fields: [
          {
            type: 'row',
            fields: [
              { name: 'attribute', type: 'relationship', relationTo: 'spec-attributes', required: true, admin: { width: '50%' } },
              { name: 'value', type: 'text', required: true, admin: { width: '50%' } },
            ],
          },
        ],
      },
    ],
  }

  // Summary fields kept up to date by hooks: they make the shop fast with many products.
  const summary: Field[] = [
    { name: 'priceFrom', type: 'number', index: true, admin: { hidden: true } },
    { name: 'priceTo', type: 'number', admin: { hidden: true } },
    { name: 'inStock', type: 'checkbox', defaultValue: true, index: true, admin: { hidden: true } },
    { name: 'filterOptions', type: 'relationship', relationTo: 'variantOptions', hasMany: true, admin: { hidden: true } },
    { name: 'ratingAverage', type: 'number', defaultValue: 0, index: true, admin: { hidden: true } },
    { name: 'ratingCount', type: 'number', defaultValue: 0, admin: { hidden: true } },
    { name: 'totalSales', type: 'number', defaultValue: 0, index: true, admin: { hidden: true } },
    { name: 'searchText', type: 'text', index: true, admin: { hidden: true } },
  ]

  return {
    ...defaultCollection,
    slug: 'products',
    labels: { singular: 'Product', plural: 'Products' },
    access: { create: shopStaff, update: shopStaff, delete: shopStaff, read: staffOrPublished },
    admin: {
      ...defaultCollection.admin,
      group: 'Store',
      hidden: hiddenWhenStoreOff,
      useAsTitle: 'title',
      defaultColumns: ['title', 'productType', 'sku', 'priceFrom', 'inventory', '_status'],
      listSearchableFields: ['title', 'sku', 'barcode'],
      preview: (data) => (data?.slug ? `/product/${data.slug}` : null),
    },
    defaultPopulate: { title: true, slug: true, gallery: true, priceFrom: true, priceTo: true, productType: true },
    fields: [
      { name: 'title', type: 'text', required: true },
      { type: 'tabs', tabs: [generalTab, variationsTab, stockTab, optionsTab, pricingTab, downloadsTab, subscriptionTab, linkedTab, specsTab, seoTab()] },
      { name: 'categories', type: 'relationship', relationTo: 'product-categories', hasMany: true, index: true, admin: { position: 'sidebar' } },
      { name: 'brand', type: 'relationship', relationTo: 'brands', index: true, admin: { position: 'sidebar' } },
      { name: 'tags', type: 'relationship', relationTo: 'product-tags', hasMany: true, admin: { position: 'sidebar' } },
      { name: 'featured', type: 'checkbox', defaultValue: false, index: true, admin: { position: 'sidebar' } },
      { name: 'publishedAt', type: 'date', index: true, admin: { position: 'sidebar', date: { pickerAppearance: 'dayAndTime' } } },
      internal({ name: 'adminNotes', label: 'Notes (staff only)', type: 'textarea', admin: { position: 'sidebar' } }),
      slugField(),
      ...summary,
    ],
    hooks: {
      ...(defaultCollection.hooks || {}),
      beforeChange: [
        ...(defaultCollection.hooks?.beforeChange || []),
        async ({ data, originalDoc, req, context }) => {
          data.enableVariants = data.productType === 'variable'
          if (data._status === 'published' && !data.publishedAt) data.publishedAt = new Date().toISOString()
          data.searchText = [data.title, data.sku, data.barcode].filter(Boolean).join(' ').toLowerCase().slice(0, 500)
          if (!context.skipProductSummary) {
            Object.assign(data, await productSummary(req.payload, { ...(originalDoc || {}), ...data }, req))
          }
          return data
        },
      ],
      afterChange: [
        ...(defaultCollection.hooks?.afterChange || []),
        logInventoryChange('products'),
        ({ doc, previousDoc, req }) => {
          // Drafts and autosaves (including the first draft made while "Create new" renders) skip this.
          if (!skipRefresh({ doc, previousDoc, req })) {
            if (doc.slug) refreshPath(`/product/${doc.slug}`)
            if (previousDoc?.slug && previousDoc.slug !== doc.slug) refreshPath(`/product/${previousDoc.slug}`)
            refreshTag('store-catalogue')
            refreshTag('products-sitemap')
          }
          return doc
        },
      ],
    },
    versions: { drafts: { autosave: { interval: 1500 }, schedulePublish: true }, maxPerDoc: 20 },
  }
}
