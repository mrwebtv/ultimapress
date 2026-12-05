import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import React from 'react'

import { AccountNav, AddressList } from '@/components/Store/Account'
import { countryName } from '@/store/fields'
import { currentShopCustomer, requireStore } from '@/store/front'

export const dynamic = 'force-dynamic'

type Doc = Record<string, unknown>

export default async function Addresses() {
  const payload = await requireStore()
  const customer = await currentShopCustomer()
  if (!customer) redirect('/account?next=/account/addresses')
  const docs = (await payload.find({ collection: 'addresses', where: { customer: { equals: customer.id } }, depth: 0, limit: 20, overrideAccess: true })).docs as unknown as Doc[]
  const addresses = docs.map((a) => ({
    id: a.id as number,
    text: [[a.firstName, a.lastName].filter(Boolean).join(' '), a.company, a.addressLine1, a.addressLine2, [a.postalCode, a.city].filter(Boolean).join(' '), a.state, a.country ? countryName(String(a.country)) : '', a.phone].filter(Boolean).join('\n'),
  }))
  return (
    <div className="container flex flex-col gap-8 py-10 md:py-14">
      <h1 className="up-heading text-3xl font-semibold md:text-4xl">My addresses</h1>
      <AccountNav current="/account/addresses" />
      <AddressList addresses={addresses} />
    </div>
  )
}

export const metadata: Metadata = { title: 'My addresses', robots: { index: false, follow: false } }
