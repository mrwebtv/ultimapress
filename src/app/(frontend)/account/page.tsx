import type { Metadata } from 'next'
import Link from 'next/link'
import React from 'react'

import { AccountForms, AccountNav, LogoutButton } from '@/components/Store/Account'
import { OrdersTable } from '@/components/Store/OrdersTable'
import { formatMoney } from '@/store/engine/money'
import { currentShopCustomer, requireStore } from '@/store/front'
import { getStoreSettings, publicStoreSettings } from '@/store/settings'

export const dynamic = 'force-dynamic'

type Doc = Record<string, unknown>

export default async function Account({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const payload = await requireStore()
  const s = await getStoreSettings(payload)
  const customer = await currentShopCustomer()
  const { next = '/account' } = await searchParams
  if (!customer)
    return (
      <div className="container py-10 md:py-16">
        <AccountForms allowRegistration={publicStoreSettings(s).allowRegistration} next={next} />
      </div>
    )
  const orders = (await payload.find({ collection: 'orders', where: { customer: { equals: customer.id } }, sort: '-createdAt', depth: 0, limit: 5, overrideAccess: true })).docs as unknown as Doc[]
  return (
    <div className="container flex flex-col gap-8 py-10 md:py-14">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="up-heading text-3xl font-semibold md:text-4xl">Hello{customer.name ? `, ${String(customer.name)}` : ''}</h1>
        <LogoutButton />
      </div>
      <AccountNav current="/account" />
      {s.rewardsEnabled && (
        <p className="rounded-[var(--radius)] border border-border bg-card p-4">
          You have <strong>{Number(customer.rewardPoints || 0)}</strong> reward points
          {s.pointValue ? ` (worth ${formatMoney(Math.round(Number(customer.rewardPoints || 0) * Number(s.pointValue) * 100), s.baseCurrency || 'EUR')})` : ''}. Use them at checkout.
        </p>
      )}
      <section>
        <h2 className="up-heading mb-4 text-xl font-semibold">Recent orders</h2>
        <OrdersTable orders={orders} />
        {orders.length === 5 && (
          <Link href="/account/orders" className="up-link mt-3 inline-block text-sm underline">
            All orders
          </Link>
        )}
      </section>
    </div>
  )
}

export const metadata: Metadata = { title: 'My account', robots: { index: false, follow: false } }
