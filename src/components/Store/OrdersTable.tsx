import Link from 'next/link'
import React from 'react'

import { formatMoney } from '@/store/engine/money'

type Doc = Record<string, unknown>

/** A customer's orders as a table. */
export function OrdersTable({ orders }: { orders: Doc[] }) {
  if (!orders.length)
    return (
      <p className="text-muted-foreground">
        No orders yet. <Link href="/shop" className="up-link underline">Visit the shop</Link>
      </p>
    )
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-sm">
        <thead>
          <tr className="border-b border-border text-left text-muted-foreground">
            <th className="py-2 pr-4 font-normal">Order</th>
            <th className="py-2 pr-4 font-normal">Date</th>
            <th className="py-2 pr-4 font-normal">Status</th>
            <th className="py-2 pr-4 font-normal">Total</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {orders.map((o) => (
            <tr key={String(o.id)} className="border-b border-border">
              <td className="py-3 pr-4 font-semibold">{String(o.orderNumber || o.id)}</td>
              <td className="py-3 pr-4">{new Date(String(o.createdAt)).toLocaleDateString()}</td>
              <td className="py-3 pr-4 capitalize">{String(o.status || '').replace('_', ' ')}</td>
              <td className="py-3 pr-4">{formatMoney(Number(o.amount || 0), String(o.currency || 'EUR'))}</td>
              <td className="py-3 text-right">
                <Link href={`/account/orders/${o.id}`} className="up-link underline">
                  View
                </Link>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
