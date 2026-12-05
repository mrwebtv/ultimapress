import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import React from 'react'

import { AccountNav } from '@/components/Store/Account'
import { currentShopCustomer, requireStore } from '@/store/front'
import { OrdersTable } from '@/components/Store/OrdersTable'

export const dynamic = 'force-dynamic'

export default async function Orders({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const payload = await requireStore()
  const customer = await currentShopCustomer()
  if (!customer) redirect('/account?next=/account/orders')
  const page = Math.max(1, Number((await searchParams).page) || 1)
  const res = await payload.find({ collection: 'orders', where: { customer: { equals: customer.id } }, sort: '-createdAt', depth: 0, limit: 20, page, overrideAccess: true })
  return (
    <div className="container flex flex-col gap-8 py-10 md:py-14">
      <h1 className="up-heading text-3xl font-semibold md:text-4xl">My orders</h1>
      <AccountNav current="/account/orders" />
      <OrdersTable orders={res.docs as unknown as Record<string, unknown>[]} />
      <div className="flex gap-3 text-sm">
        {res.hasPrevPage && <a className="up-link underline" href={`/account/orders?page=${page - 1}`}>Newer</a>}
        {res.hasNextPage && <a className="up-link underline" href={`/account/orders?page=${page + 1}`}>Older</a>}
      </div>
    </div>
  )
}

export const metadata: Metadata = { title: 'My orders', robots: { index: false, follow: false } }
