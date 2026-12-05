import type { CollectionConfig, Field } from 'payload'

import { hiddenWhenStoreOff } from '../enabled'
import { shopStaff, staffOrPublished } from '../access'
import { saleFields, stockFields, refreshProductSummary, takeField } from './products'
import { logInventoryChange } from '../stock'
import { refreshTag, skipRefresh } from '../revalidate'

const idOf = (v: unknown) => (v && typeof v === 'object' ? (v as { id: number | string }).id : (v as number | string))

/** Variations of a variable product: the plugin's variants with SKU, barcode, prices, stock, size and photos. */
export const variantsOverride = ({ defaultCollection }: { defaultCollection: CollectionConfig }): CollectionConfig => {
  const plugin = defaultCollection.fields
  const keep = ['title', 'product', 'options'].map((n) => takeField(plugin, n)).filter(Boolean) as Field[]
  const inventory = takeField(plugin, 'inventory') as Field

  return {
    ...defaultCollection,
    labels: { singular: 'Variation', plural: 'Variations' },
    access: { create: shopStaff, update: shopStaff, delete: shopStaff, read: staffOrPublished },
    admin: {
      ...defaultCollection.admin,
      group: 'Store',
      hidden: true,
      description: 'Variations are made and edited from their product (Variations tab).',
      defaultColumns: ['title', 'sku', 'price', 'inventory', 'enabled'],
      listSearchableFields: ['title', 'sku', 'barcode'],
    },
    fields: [
      ...keep,
      { name: 'enabled', label: 'For sale', type: 'checkbox', defaultValue: true, admin: { position: 'sidebar' } },
      ...saleFields().map((f) => {
        // A variation without its own price uses the product's.
        if (f.type === 'row' && f.fields.some((x) => 'name' in x && x.name === 'price')) {
          return {
            ...f,
            fields: f.fields.map((x) =>
              'name' in x && x.name === 'price'
                ? { ...x, admin: { ...(x.admin || {}), description: 'Empty uses the product price.' } }
                : x,
            ),
          } as Field
        }
        return f
      }),
      ...stockFields({ variant: true }),
      { ...(inventory as object), label: 'Stock', min: undefined, admin: { description: 'Can go below zero with backorders.' } } as Field,
      { name: 'images', label: 'Photos', type: 'upload', relationTo: 'media', hasMany: true, admin: { description: 'Shown when a customer picks this variation.' } },
      { name: 'costPrice', label: 'Cost price', type: 'number', min: 0, admin: { step: 0.01 } },
    ],
    hooks: {
      ...(defaultCollection.hooks || {}),
      afterChange: [
        ...(defaultCollection.hooks?.afterChange || []),
        logInventoryChange('variants'),
        async ({ doc, previousDoc, req, context }) => {
          if (context.skipProductSummary) return doc
          const ids = new Set([idOf(doc.product), idOf(previousDoc?.product)].filter((x) => x !== undefined && x !== null))
          for (const id of ids) await refreshProductSummary(req.payload, id, req)
          if (!skipRefresh({ doc, previousDoc, req })) refreshTag('store-catalogue')
          return doc
        },
      ],
      afterDelete: [
        ...(defaultCollection.hooks?.afterDelete || []),
        async ({ doc, req }) => {
          const id = idOf(doc.product)
          if (id !== undefined && id !== null) await refreshProductSummary(req.payload, id, req)
          return doc
        },
      ],
    },
    versions: { drafts: { autosave: { interval: 1500 } }, maxPerDoc: 10 },
  }
}

/** Attributes (size, colour, material, anything): the plugin's variant types. */
export const variantTypesOverride = ({ defaultCollection }: { defaultCollection: CollectionConfig }): CollectionConfig => ({
  ...defaultCollection,
  labels: { singular: 'Attribute', plural: 'Attributes' },
  access: { create: shopStaff, update: shopStaff, delete: shopStaff, read: () => true },
  admin: {
    ...defaultCollection.admin,
    group: 'Store',
    hidden: hiddenWhenStoreOff,
    description: 'Size, colour, material or anything else. Add the values below, then use the attribute on variable products.',
  },
  fields: [
    ...defaultCollection.fields.map((f) =>
      'name' in f && f.name === 'name'
        ? ({ ...f, admin: { ...(f.admin || {}), description: 'A short code, e.g. size or colour.' } } as Field)
        : 'name' in f && f.name === 'options'
          ? ({ ...f, label: 'Values' } as Field)
          : f,
    ),
    {
      name: 'display',
      label: 'Show as',
      type: 'select',
      defaultValue: 'buttons',
      options: [
        { label: 'Buttons', value: 'buttons' },
        { label: 'Colour swatches', value: 'swatches' },
        { label: 'Dropdown', value: 'dropdown' },
      ],
    },
    { name: 'filterable', label: 'Show as a filter in the shop', type: 'checkbox', defaultValue: true },
    { name: 'order', type: 'number', defaultValue: 0 },
  ],
})

/** Values of an attribute (S, M, L or Red, Blue), with an optional colour swatch. */
export const variantOptionsOverride = ({ defaultCollection }: { defaultCollection: CollectionConfig }): CollectionConfig => ({
  ...defaultCollection,
  labels: { singular: 'Attribute value', plural: 'Attribute values' },
  access: { create: shopStaff, update: shopStaff, delete: shopStaff, read: () => true },
  admin: { ...defaultCollection.admin, group: 'Store', hidden: true },
  fields: [
    ...defaultCollection.fields.map((f) =>
      'name' in f && f.name === 'value'
        ? ({ ...f, admin: { ...(f.admin || {}), description: 'A short code, e.g. xl or navy.' } } as Field)
        : f,
    ),
    { name: 'swatch', label: 'Swatch colour', type: 'text', admin: { description: 'For colour swatches, e.g. #1E3A8A.' } },
    { name: 'order', type: 'number', defaultValue: 0 },
  ],
})
