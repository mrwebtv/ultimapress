/**
 * How the Store node of the Spine is laid out: sections, in order, with their items in order.
 *
 * An item is a collection slug, a global slug written `global:<slug>`, or one of the
 * built-in store pages below. Store collections and globals are placed by slug here,
 * whatever their `admin.group`, so none of them ever falls into "Your features".
 * A store collection or global that is not in the list is left out of the menu on
 * purpose (variations and attribute values are edited from their product or attribute,
 * addresses from the customer, specification groups from Specifications).
 */
export const STORE_PAGES = {
  reports: { label: 'Reports', path: '/store-reports', meta: 'Sales, best sellers, tax, stock', staff: true, external: false },
  'view-shop': { label: 'View shop', path: '/shop', meta: 'Opens in a new tab', staff: false, external: true },
  import: { label: 'Import and export', path: '/store-import-export', meta: 'Spreadsheets (CSV)', staff: true, external: false },
} as const

export type StorePage = keyof typeof STORE_PAGES

export const STORE_MENU: { heading: string; items: string[] }[] = [
  { heading: 'Sales', items: ['orders', 'subscriptions', 'return-requests', 'customers', 'product-reviews', 'reports', 'view-shop'] },
  {
    heading: 'Catalogue',
    items: ['products', 'product-categories', 'brands', 'product-tags', 'variantTypes', 'spec-attributes', 'product-files'],
  },
  { heading: 'Marketing', items: ['coupons', 'gift-cards', 'reward-transactions', 'customer-groups', 'membership-plans', 'memberships'] },
  { heading: 'Stock', items: ['stock-movements', 'suppliers', 'purchase-orders', 'import'] },
  { heading: 'Store records', items: ['transactions', 'carts', 'download-grants', 'customer-uploads'] },
  {
    heading: 'Settings',
    items: ['global:store-settings', 'shipping-zones', 'tax-classes', 'tax-rates', 'order-statuses', 'store-emails'],
  },
]

/** Store entities that are never menu links. */
const STORE_UNLISTED = ['spec-groups', 'variants', 'variantOptions', 'addresses']

const inMenu = new Set<string>(STORE_MENU.flatMap((s) => s.items))

/** True for a store collection or global with a place in the menu. */
export const inStoreMenu = (key: string): boolean => inMenu.has(key)

/** True for any store collection or global, listed or deliberately left out. */
export const isStoreEntity = (key: string): boolean => inMenu.has(key) || STORE_UNLISTED.includes(key)
