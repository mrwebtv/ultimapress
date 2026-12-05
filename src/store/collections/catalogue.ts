import fs from 'fs/promises'
import path from 'path'
import type { CollectionAfterChangeHook, CollectionConfig } from 'payload'
import { slugField } from 'payload'

import { hiddenWhenStoreOff } from '../enabled'
import { shopAdmin, shopStaff } from '../access'
import { seoTab } from '../fields'
import { refreshTag, skipRefresh } from '../revalidate'

/** The two private folders: digital downloads and files customers attach. */
export type PrivateFolder = 'downloads' | 'customer-uploads'

/** Private files live outside the public folder. */
export const privateFilesDir = (folder: PrivateFolder) =>
  // up-security: no visitor input: the folder is one of two fixed names in the code, and STORE_FILES_DIR is set by the server owner.
  path.resolve(process.env.STORE_FILES_DIR || path.resolve(process.cwd(), 'data', 'store-files'), folder)

/** A stored file's name must be a plain name: no slashes, no "..", not hidden, no control characters. */
const isPlainName = (name: string) =>
  name.length > 0 &&
  name.length <= 255 &&
  !name.startsWith('.') &&
  !name.includes('..') &&
  !/[\/\\\x00-\x1f]/.test(name) &&
  path.basename(name) === name

/**
 * Reads one private file by the name stored in its database record. Returns null when the name
 * is not a plain file name, would point outside the folder, or the file is missing.
 */
export async function readPrivateFile(folder: PrivateFolder, filename: unknown): Promise<Buffer | null> {
  const name = String(filename || '')
  if (!isPlainName(name)) return null
  const dir = privateFilesDir(folder)
  // up-security: the name comes from the database record (set by Payload when the file was uploaded), is checked to be a plain file name above, and the resolved path must stay inside the private folder.
  const full = path.resolve(dir, name)
  if (!full.startsWith(dir + path.sep)) return null
  try {
    // up-security: full is checked above to be a plain file name inside the fixed private folder.
    return await fs.readFile(full)
  } catch {
    return null
  }
}

const revalidateShop: CollectionAfterChangeHook = ({ doc, previousDoc, req }) => {
  if (!skipRefresh({ doc, previousDoc, req })) {
    refreshTag('store-catalogue')
    refreshTag('products-sitemap')
  }
  return doc
}

const anyoneRead = () => true

/** Product categories, with subcategories (parent and breadcrumbs from the nested docs plugin). */
export const ProductCategories: CollectionConfig = {
  slug: 'product-categories',
  labels: { singular: 'Product category', plural: 'Product categories' },
  admin: { group: 'Store', useAsTitle: 'title', hidden: hiddenWhenStoreOff, defaultColumns: ['title', 'parent', 'slug'] },
  access: { read: anyoneRead, create: shopStaff, update: shopStaff, delete: shopStaff },
  fields: [
    { name: 'title', type: 'text', required: true },
    {
      type: 'tabs',
      tabs: [
        {
          label: 'Category',
          fields: [
            { name: 'description', type: 'textarea' },
            { name: 'image', type: 'upload', relationTo: 'media' },
            { name: 'order', type: 'number', defaultValue: 0, admin: { description: 'Lower numbers come first.' } },
          ],
        },
        seoTab(),
      ],
    },
    slugField({ position: undefined }),
  ],
  hooks: { afterChange: [revalidateShop] },
}

export const Brands: CollectionConfig = {
  slug: 'brands',
  admin: { group: 'Store', useAsTitle: 'title', hidden: hiddenWhenStoreOff },
  access: { read: anyoneRead, create: shopStaff, update: shopStaff, delete: shopStaff },
  fields: [
    { name: 'title', label: 'Name', type: 'text', required: true },
    {
      type: 'tabs',
      tabs: [
        {
          label: 'Brand',
          fields: [
            { name: 'logo', type: 'upload', relationTo: 'media' },
            { name: 'description', type: 'textarea' },
            { name: 'website', type: 'text' },
          ],
        },
        seoTab(),
      ],
    },
    slugField({ position: undefined }),
  ],
  hooks: { afterChange: [revalidateShop] },
}

export const ProductTags: CollectionConfig = {
  slug: 'product-tags',
  labels: { singular: 'Product tag', plural: 'Product tags' },
  admin: { group: 'Store', useAsTitle: 'title', hidden: hiddenWhenStoreOff },
  access: { read: anyoneRead, create: shopStaff, update: shopStaff, delete: shopStaff },
  fields: [{ name: 'title', type: 'text', required: true }, slugField({ position: undefined })],
  hooks: { afterChange: [revalidateShop] },
}

/** Attribute groups for specifications, e.g. "Dimensions" or "Technical". */
export const SpecGroups: CollectionConfig = {
  slug: 'spec-groups',
  labels: { singular: 'Specification group', plural: 'Specification groups' },
  admin: {
    group: 'Store',
    useAsTitle: 'title',
    hidden: hiddenWhenStoreOff,
    description: 'Groups for the specification table on product pages, e.g. "Dimensions" or "Technical". Opened from Store > Specifications.',
  },
  access: { read: anyoneRead, create: shopStaff, update: shopStaff, delete: shopStaff },
  fields: [
    { name: 'title', type: 'text', required: true },
    { name: 'order', type: 'number', defaultValue: 0 },
  ],
}

/** One line of a specification table, e.g. "Battery life" in "Technical". */
export const SpecAttributes: CollectionConfig = {
  slug: 'spec-attributes',
  labels: { singular: 'Specification', plural: 'Specifications' },
  admin: {
    group: 'Store',
    useAsTitle: 'title',
    hidden: hiddenWhenStoreOff,
    defaultColumns: ['title', 'group', 'order'],
    // Specification groups are managed from here: they have no menu link of their own.
    components: { beforeListTable: ['@/components/admin/Store/SpecGroupsLink#SpecGroupsLink'] },
  },
  access: { read: anyoneRead, create: shopStaff, update: shopStaff, delete: shopStaff },
  fields: [
    { name: 'title', type: 'text', required: true },
    {
      name: 'group',
      type: 'relationship',
      relationTo: 'spec-groups',
      required: true,
      admin: { description: 'Pick a group, or add one with the + button (e.g. Dimensions, Technical).' },
    },
    { name: 'order', type: 'number', defaultValue: 0 },
  ],
}

/** Customer groups, e.g. Wholesale: their own prices and an optional discount. */
export const CustomerGroups: CollectionConfig = {
  slug: 'customer-groups',
  labels: { singular: 'Customer group', plural: 'Customer groups' },
  admin: {
    group: 'Store',
    useAsTitle: 'title',
    hidden: hiddenWhenStoreOff,
    description: 'For example Wholesale. Give a group its own prices on each product, or a discount on everything.',
  },
  access: { read: shopStaff, create: shopAdmin, update: shopAdmin, delete: shopAdmin },
  fields: [
    { name: 'title', type: 'text', required: true },
    {
      name: 'discountPercent',
      label: 'Discount on every product (%)',
      type: 'number',
      min: 0,
      max: 100,
      admin: { description: 'Used where a product has no price of its own for this group.' },
    },
    {
      name: 'taxExempt',
      label: 'No tax for this group',
      type: 'checkbox',
      defaultValue: false,
      admin: { description: 'For example businesses buying with a VAT number in another EU country.' },
    },
    {
      name: 'minimumOrder',
      label: 'Minimum order for this group',
      type: 'number',
      min: 0,
      admin: { step: 0.01, description: 'Optional. In the store currency.' },
    },
  ],
}

/** Tax classes, e.g. Standard, Reduced, Zero. Each product picks one. */
export const TaxClasses: CollectionConfig = {
  slug: 'tax-classes',
  labels: { singular: 'Tax class', plural: 'Tax classes' },
  admin: {
    group: 'Store',
    useAsTitle: 'title',
    hidden: hiddenWhenStoreOff,
    description: 'Products without a tax class use "standard". Rates for each class are set in Tax rates.',
  },
  access: { read: shopStaff, create: shopAdmin, update: shopAdmin, delete: shopAdmin },
  fields: [
    { name: 'title', type: 'text', required: true },
    {
      name: 'key',
      type: 'text',
      required: true,
      unique: true,
      admin: { description: 'A short code used by tax rates, e.g. standard, reduced, zero.' },
      hooks: { beforeValidate: [({ value }) => (typeof value === 'string' ? value.trim().toLowerCase().replace(/[^a-z0-9-]+/g, '-') : value)] },
    },
  ],
}

/** Tax and VAT rates by country and region. */
export const TaxRates: CollectionConfig = {
  slug: 'tax-rates',
  labels: { singular: 'Tax rate', plural: 'Tax rates' },
  admin: {
    group: 'Store',
    useAsTitle: 'name',
    hidden: hiddenWhenStoreOff,
    defaultColumns: ['name', 'country', 'region', 'rate', 'taxClass'],
    description:
      'For each place you charge tax: the country, optionally a region or postcodes, and the rate. Leave the country empty for everywhere.',
  },
  access: { read: shopStaff, create: shopAdmin, update: shopAdmin, delete: shopAdmin },
  fields: [
    {
      type: 'row',
      fields: [
        { name: 'name', type: 'text', required: true, defaultValue: 'VAT', admin: { width: '40%' } },
        { name: 'rate', label: 'Rate (%)', type: 'number', required: true, min: 0, max: 100, admin: { width: '20%', step: 0.001 } },
        { name: 'taxClass', label: 'Tax class', type: 'text', defaultValue: 'standard', admin: { width: '40%', description: 'The key of a tax class.' } },
      ],
    },
    {
      type: 'row',
      fields: [
        { name: 'country', type: 'text', admin: { width: '33%', description: 'Two-letter code, e.g. IE, DE, US. Empty = all.' } },
        { name: 'region', type: 'text', admin: { width: '33%', description: 'State or county code, e.g. CA. Empty = all.' } },
        { name: 'priority', type: 'number', defaultValue: 1, admin: { width: '33%', description: 'Rates with different priorities add up.' } },
      ],
    },
    { name: 'postcodes', type: 'textarea', admin: { description: 'Optional, one per line. Use * at the end for a prefix, or 1000...1999 for a range.' } },
    {
      type: 'row',
      fields: [
        { name: 'compound', type: 'checkbox', defaultValue: false, admin: { description: 'Charged on top of the other taxes.' } },
        { name: 'shipping', label: 'Also on shipping', type: 'checkbox', defaultValue: true },
      ],
    },
  ],
}

/** Files sold as digital downloads. Never public: customers get them through a download link. */
export const ProductFiles: CollectionConfig = {
  slug: 'product-files',
  labels: { singular: 'Download file', plural: 'Download files' },
  admin: { group: 'Store', useAsTitle: 'filename', hidden: hiddenWhenStoreOff, description: 'Files for digital products. Only customers who bought them can download them.' },
  access: { read: shopStaff, create: shopStaff, update: shopStaff, delete: shopStaff },
  upload: { staticDir: privateFilesDir('downloads') },
  fields: [{ name: 'title', type: 'text' }],
}

/** Files customers attach to an extra option (e.g. artwork for printing), and review photos. */
export const CustomerUploads: CollectionConfig = {
  slug: 'customer-uploads',
  labels: { singular: 'Customer file', plural: 'Customer files' },
  admin: { group: 'Store', useAsTitle: 'filename', hidden: hiddenWhenStoreOff },
  // Created only through /api/store/upload, which checks type, size and rate limits.
  access: { read: shopStaff, create: () => false, update: shopStaff, delete: shopStaff },
  upload: {
    staticDir: privateFilesDir('customer-uploads'),
    mimeTypes: ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'application/pdf'],
  },
  fields: [
    { name: 'kind', type: 'select', defaultValue: 'option', options: [{ label: 'Product option', value: 'option' }, { label: 'Review photo', value: 'review' }] },
    { name: 'token', type: 'text', index: true, admin: { hidden: true }, access: { read: () => false } },
    { name: 'approved', type: 'checkbox', defaultValue: false, admin: { description: 'Review photos are shown on the site once their review is approved.' } },
  ],
}
