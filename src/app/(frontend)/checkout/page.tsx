import type { Metadata } from 'next'
import React from 'react'

import { CheckoutPage } from '@/components/Store/Checkout'
import { COUNTRY_OPTIONS } from '@/store/fields'
import { currentShopCustomer, requireStore } from '@/store/front'
import { getStoreSettings } from '@/store/settings'

export const dynamic = 'force-dynamic'

type Doc = Record<string, unknown>

export default async function Checkout({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const payload = await requireStore()
  const s = await getStoreSettings(payload)
  const sell = new Set((s.sellToCountries || []).map(String))
  const countries = sell.size ? COUNTRY_OPTIONS.filter((c) => sell.has(c.value)) : COUNTRY_OPTIONS
  let termsUrl: string | null = null
  if (s.termsPage) {
    const id = typeof s.termsPage === 'object' ? (s.termsPage as Doc).id : s.termsPage
    const page = (await payload.findByID({ collection: 'pages', id: id as number, depth: 0, overrideAccess: true }).catch(() => null)) as Doc | null
    if (page?.slug) termsUrl = page.slug === 'home' ? '/' : `/${page.slug}`
  }
  const customer = await currentShopCustomer()
  const addresses = customer
    ? ((await payload.find({ collection: 'addresses', where: { customer: { equals: customer.id } }, depth: 0, limit: 10, overrideAccess: true })).docs as unknown as Doc[]).map((a) => ({
        id: a.id as number,
        title: (a.title as string) || undefined,
        firstName: (a.firstName as string) || '',
        lastName: (a.lastName as string) || '',
        company: (a.company as string) || '',
        addressLine1: (a.addressLine1 as string) || '',
        addressLine2: (a.addressLine2 as string) || '',
        city: (a.city as string) || '',
        state: (a.state as string) || '',
        postalCode: (a.postalCode as string) || '',
        country: (a.country as string) || '',
        phone: (a.phone as string) || '',
      }))
    : []
  const sp = await searchParams
  const defaultCountry = countries.length === 1 ? countries[0].value : sell.has(String(s.storeCountry)) || !sell.size ? String(s.storeCountry || '') : ''
  return (
    <div className="container py-10 md:py-14">
      <h1 className="up-heading mb-8 text-3xl font-semibold md:text-4xl">Checkout</h1>
      <CheckoutPage countries={countries} defaultCountry={defaultCountry} termsUrl={termsUrl} savedAddresses={addresses} cancelled={sp.cancelled === '1'} />
    </div>
  )
}

export const metadata: Metadata = { title: 'Checkout', robots: { index: false, follow: false } }
