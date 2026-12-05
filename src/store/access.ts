import type { Access, FieldAccess, PayloadRequest } from 'payload'

import { hasRole } from '@/access/roles'
import { clientIp as realClientIp } from '@/utilities/clientIp'

/**
 * Who can do what in the store.
 * - Administrators: everything, including Store settings, payments and taxes.
 * - Editors: run the shop day to day (products, orders, stock, reviews, returns).
 * - Customers: shoppers with an account in the "customers" collection. They can never
 *   open the admin; they only see their own orders, addresses and downloads.
 */
type MaybeUser = object | null | undefined

export const isCustomer = (user: MaybeUser): boolean =>
  Boolean(user && (user as { collection?: string }).collection === 'customers')

export const customerId = (user: MaybeUser): number | string | null =>
  isCustomer(user) ? ((user as { id: number | string }).id ?? null) : null

export const isShopStaff = (user: MaybeUser): boolean => hasRole(user, 'admin', 'editor')

export const shopStaff: Access = ({ req: { user } }) => isShopStaff(user)
export const shopAdmin: Access = ({ req: { user } }) => hasRole(user, 'admin')
export const shopStaffField: FieldAccess = ({ req: { user } }) => isShopStaff(user)
export const shopAdminField: FieldAccess = ({ req: { user } }) => hasRole(user, 'admin')

/** Staff see everything; visitors only what is published. */
export const staffOrPublished: Access = ({ req: { user } }) =>
  isShopStaff(user) ? true : { _status: { equals: 'published' } }

/** Staff see everything; a customer only documents whose `field` points at them. */
export const staffOrOwner =
  (field = 'customer'): Access =>
  ({ req: { user } }) => {
    if (isShopStaff(user)) return true
    const id = customerId(user)
    if (id !== null) return { [field]: { equals: id } }
    return false
  }

/** The address a visitor came from, for rate limits (one that visitors cannot fake: src/utilities/clientIp.ts). */
export const clientIp = (req: PayloadRequest) => realClientIp(req) || 'local'

const g = globalThis as unknown as { __upStoreRate?: Map<string, number[]> }

/**
 * A small in-memory rate limit: at most `max` calls per `windowMs` for one key.
 * Returns true when the call may go ahead.
 */
export function rateLimit(key: string, max: number, windowMs: number): boolean {
  const map: Map<string, number[]> = (g.__upStoreRate ??= new Map<string, number[]>())
  const now = Date.now()
  const hits = (map.get(key) || []).filter((t) => now - t < windowMs)
  if (hits.length >= max) {
    map.set(key, hits)
    return false
  }
  hits.push(now)
  map.set(key, hits)
  if (map.size > 20_000) {
    for (const [k, v] of map) if (!v.some((t) => now - t < windowMs)) map.delete(k)
  }
  return true
}

export const tooMany = () =>
  Response.json({ error: 'Too many requests. Please wait a moment and try again.' }, { status: 429 })
