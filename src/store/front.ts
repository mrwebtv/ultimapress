import { customerFromHeaders } from './customerAuth'
import configPromise from '@payload-config'
import { cookies, headers } from 'next/headers'
import { notFound } from 'next/navigation'
import { getPayload, type Payload } from 'payload'
import { cache } from 'react'

import { getSiteSettings } from '@/utilities/getSiteSettings'
import type { ViewContext } from './catalogue'
import { isStoreEnabled } from './enabled'

type Doc = Record<string, unknown>
type ID = number | string
const idOf = (v: unknown): ID => (v && typeof v === 'object' ? (v as { id: ID }).id : (v as ID))

/** Shop pages call this first: a 404 while the Store switch is off. */
export async function requireStore(): Promise<Payload> {
  const settings = await getSiteSettings()
  if (!settings.enableStore) notFound()
  const payload = await getPayload({ config: configPromise })
  if (!(await isStoreEnabled(payload))) notFound()
  return payload
}

/** Is the shop on? For things shown around the site (header basket, sitemap). */
export async function storeIsOn(): Promise<boolean> {
  try {
    const settings = await getSiteSettings()
    return Boolean(settings.enableStore)
  } catch {
    return false
  }
}

/** The logged-in shop customer (full record) for this request, or null. */
export const currentShopCustomer = cache(async (): Promise<Doc | null> => {
  try {
    const payload = await getPayload({ config: configPromise })
    // The customer's own login cookie (an admin may be logged in at the same time).
    const me = await customerFromHeaders(payload, await headers())
    if (!me) return null
    return (await payload.findByID({ collection: 'customers', id: me.id, depth: 0, overrideAccess: true })) as unknown as Doc
  } catch {
    return null
  }
})

/** Currency (from the visitor's choice) and customer group prices, for showing prices. */
export const viewContext = cache(async (): Promise<ViewContext> => {
  const jar = await cookies()
  const currency = jar.get('up_currency')?.value
  const customer = await currentShopCustomer()
  let customerGroup: ViewContext['customerGroup'] = null
  let taxExempt = false
  if (customer?.group) {
    try {
      const payload = await getPayload({ config: configPromise })
      const g = (await payload.findByID({ collection: 'customer-groups', id: idOf(customer.group), depth: 0, overrideAccess: true })) as unknown as Doc
      customerGroup = { id: g.id as ID, discountPercent: g.discountPercent as number }
      taxExempt = Boolean(g.taxExempt)
    } catch {
      /* group removed */
    }
  }
  return { currency: currency && /^[A-Z]{3}$/.test(currency) ? currency : null, customerGroup, taxExempt }
})
