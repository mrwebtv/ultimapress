import type { Metadata } from 'next'
import { notFound, redirect } from 'next/navigation'
import React from 'react'

import { OrderView } from '@/components/Store/OrderView'
import { currentShopCustomer, requireStore } from '@/store/front'

export const dynamic = 'force-dynamic'

type Doc = Record<string, unknown>

export default async function AccountOrder({ params }: { params: Promise<{ id: string }> }) {
  const payload = await requireStore()
  const { id } = await params
  const customer = await currentShopCustomer()
  if (!customer) redirect(`/account?next=/account/orders/${encodeURIComponent(id)}`)
  if (!/^\d{1,12}$/.test(id)) notFound()
  const order = (await payload.findByID({ collection: 'orders', id: Number(id), depth: 1, overrideAccess: true }).catch(() => null)) as Doc | null
  const ownerId = order?.customer && typeof order.customer === 'object' ? (order.customer as Doc).id : order?.customer
  if (!order || String(ownerId) !== String(customer.id)) notFound()
  return (
    <div className="container py-10 md:py-14">
      <OrderView payload={payload} order={order} isOwner />
    </div>
  )
}

export const metadata: Metadata = { title: 'Order', robots: { index: false, follow: false } }
