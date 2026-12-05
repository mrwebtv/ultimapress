import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import React from 'react'

import { OrderView } from '@/components/Store/OrderView'
import { currentShopCustomer, requireStore } from '@/store/front'
import { safeEqual } from '@/store/endpoints/util'

export const dynamic = 'force-dynamic'

type Doc = Record<string, unknown>

/** The order confirmation page, opened with the secret key from checkout or the email. */
export default async function OrderPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  const payload = await requireStore()
  const { id } = await params
  const { key = '', paid } = await searchParams
  if (!/^\d{1,12}$/.test(id)) notFound()
  const order = (await payload.findByID({ collection: 'orders', id: Number(id), depth: 1, overrideAccess: true, showHiddenFields: true }).catch(() => null)) as Doc | null
  if (!order) notFound()
  const customer = await currentShopCustomer()
  const owner = Boolean(customer && order.customer && String(typeof order.customer === 'object' ? (order.customer as Doc).id : order.customer) === String(customer.id))
  const keyOk = /^[a-f0-9]{48}$/.test(key) && safeEqual(String(order.accessToken || ''), key)
  if (!owner && !keyOk) notFound()
  return (
    <div className="container py-10 md:py-14">
      <OrderView payload={payload} order={order} accessKey={keyOk ? key : undefined} isOwner={owner} thankYou={Boolean(paid) || keyOk} />
    </div>
  )
}

export const metadata: Metadata = { title: 'Your order', robots: { index: false, follow: false } }
