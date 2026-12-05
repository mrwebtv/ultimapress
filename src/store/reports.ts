import type { Payload } from 'payload'

import { currencyInfo, toMajor } from './engine/money'
import { getStoreSettings } from './settings'

type Doc = Record<string, unknown>
const idOf = (v: unknown) => (v && typeof v === 'object' ? (v as { id: number | string }).id : (v as number | string))

export type ReportType = 'sales' | 'products' | 'customers' | 'coupons' | 'taxes' | 'stock'

export type Report = { title: string; headers: string[]; rows: (string | number)[][]; summary: { label: string; value: string | number }[] }

const COUNTED = ['processing', 'shipped', 'completed', 'refunded']

/** Orders in a date range, page by page so a large shop does not run out of memory. */
async function* ordersBetween(payload: Payload, from: Date, to: Date) {
  let page = 1
  for (;;) {
    const res = await payload.find({
      collection: 'orders',
      where: { and: [{ createdAt: { greater_than_equal: from.toISOString() } }, { createdAt: { less_than_equal: to.toISOString() } }, { status: { in: COUNTED } }] },
      depth: 0,
      limit: 500,
      page,
      sort: 'createdAt',
      overrideAccess: true,
    })
    for (const d of res.docs as unknown as Doc[]) yield d
    if (!res.hasNextPage) break
    page++
  }
}

/**
 * Store reports. Amounts in other currencies are converted back to the store currency
 * with the rate saved on each order, so everything adds up in one currency.
 */
export async function buildReport(payload: Payload, type: ReportType, from: Date, to: Date): Promise<Report> {
  const s = await getStoreSettings(payload)
  const base = currencyInfo(s.baseCurrency || 'EUR')
  const toBase = (o: Doc, v: unknown) => {
    const cur = currencyInfo(String(o.currency || base.code))
    return Math.round((toMajor(Number(v || 0), cur) / Number(o.exchangeRate || 1)) * 100) / 100
  }
  const fmt = (n: number) => Math.round(n * 100) / 100

  if (type === 'stock') {
    const rows: (string | number)[][] = []
    let units = 0
    let value = 0
    for (const collection of ['products', 'variants'] as const) {
      let page = 1
      for (;;) {
        const res = await payload.find({ collection, where: { manageStock: { equals: true } }, depth: 0, limit: 500, page, overrideAccess: true, draft: true })
        for (const d of res.docs as unknown as Doc[]) {
          const qty = Number(d.inventory || 0)
          const cost = Number(d.costPrice ?? d.price ?? 0)
          units += Math.max(0, qty)
          value += Math.max(0, qty) * cost
          rows.push([collection === 'variants' ? 'Variation' : 'Product', String(d.title || ''), String(d.sku || ''), qty, fmt(cost), fmt(Math.max(0, qty) * cost)])
        }
        if (!res.hasNextPage) break
        page++
      }
    }
    return {
      title: 'Stock value',
      headers: ['Type', 'Name', 'SKU', 'In stock', `Cost each (${base.code})`, `Value (${base.code})`],
      rows: rows.sort((a, b) => Number(b[5]) - Number(a[5])),
      summary: [
        { label: 'Units in stock', value: units },
        { label: `Stock value (${base.code})`, value: fmt(value) },
      ],
    }
  }

  if (type === 'sales') {
    const days = new Map<string, { orders: number; gross: number; discounts: number; shipping: number; tax: number; refunds: number; net: number }>()
    let orders = 0
    for await (const o of ordersBetween(payload, from, to)) {
      const day = String(o.createdAt).slice(0, 10)
      const d = days.get(day) || { orders: 0, gross: 0, discounts: 0, shipping: 0, tax: 0, refunds: 0, net: 0 }
      const gross = toBase(o, o.amount) + toBase(o, o.giftCardTotal) + toBase(o, o.pointsTotal)
      d.orders++
      d.gross += gross
      d.discounts += toBase(o, o.discountTotal)
      d.shipping += toBase(o, o.shippingTotal)
      d.tax += toBase(o, o.taxTotal)
      d.refunds += toBase(o, o.refundedTotal)
      // Delivery without its tax (its tax is already in taxTotal; the delivery line holds it
      // when prices include tax).
      const shippingNet = toBase(o, o.shippingTotal) - (o.pricesIncludeTax !== false ? toBase(o, o.shippingTax) : 0)
      d.net += gross - toBase(o, o.refundedTotal) - toBase(o, o.taxTotal) - shippingNet
      days.set(day, d)
      orders++
    }
    const rows = [...days.entries()].map(([day, d]) => [day, d.orders, fmt(d.gross), fmt(d.discounts), fmt(d.shipping), fmt(d.tax), fmt(d.refunds), fmt(d.net)])
    const sum = (i: number) => fmt(rows.reduce((t, r) => t + Number(r[i]), 0))
    return {
      title: 'Sales',
      headers: ['Date', 'Orders', 'Gross sales', 'Discounts', 'Shipping', 'Tax', 'Refunds', 'Net sales'],
      rows,
      summary: [
        { label: 'Orders', value: orders },
        { label: `Gross sales (${base.code})`, value: sum(2) },
        { label: `Net sales (${base.code})`, value: sum(7) },
        { label: 'Average order', value: orders ? fmt(sum(2) / orders) : 0 },
        { label: 'Refunds', value: sum(6) },
      ],
    }
  }

  if (type === 'products') {
    const map = new Map<string, { title: string; sku: string; qty: number; revenue: number; orders: number }>()
    for await (const o of ordersBetween(payload, from, to)) {
      for (const i of (o.items as unknown as Doc[]) || []) {
        const key = `${idOf(i.product)}:${i.variant ? idOf(i.variant) : ''}`
        const m = map.get(key) || { title: String(i.title || ''), sku: String(i.sku || ''), qty: 0, revenue: 0, orders: 0 }
        const qty = Number(i.quantity || 0) - Number(i.refundedQty || 0)
        m.qty += qty
        m.revenue += toBase(o, Number(i.total || 0))
        m.orders++
        map.set(key, m)
      }
    }
    const rows = [...map.values()].sort((a, b) => b.qty - a.qty).map((m) => [m.title, m.sku, m.qty, m.orders, fmt(m.revenue)])
    return { title: 'Best sellers', headers: ['Product', 'SKU', 'Items sold', 'Orders', `Sales (${base.code})`], rows, summary: [{ label: 'Products sold', value: rows.length }] }
  }

  if (type === 'customers') {
    const map = new Map<string, { name: string; email: string; orders: number; spent: number; last: string }>()
    for await (const o of ordersBetween(payload, from, to)) {
      const email = String(o.customerEmail || '').toLowerCase()
      const m = map.get(email) || { name: String(o.customerName || ''), email, orders: 0, spent: 0, last: '' }
      m.orders++
      m.spent += toBase(o, o.amount) - toBase(o, o.refundedTotal)
      m.last = String(o.createdAt).slice(0, 10)
      map.set(email, m)
    }
    const newCustomers = await payload.count({ collection: 'customers', where: { and: [{ createdAt: { greater_than_equal: from.toISOString() } }, { createdAt: { less_than_equal: to.toISOString() } }] }, overrideAccess: true })
    const rows = [...map.values()].sort((a, b) => b.spent - a.spent).map((m) => [m.name, m.email, m.orders, fmt(m.spent), fmt(m.spent / m.orders), m.last])
    return {
      title: 'Customers',
      headers: ['Name', 'Email', 'Orders', `Spent (${base.code})`, 'Average order', 'Last order'],
      rows,
      summary: [
        { label: 'Customers who ordered', value: rows.length },
        { label: 'New accounts', value: newCustomers.totalDocs },
        { label: 'Returning customers', value: rows.filter((r) => Number(r[2]) > 1).length },
      ],
    }
  }

  if (type === 'coupons') {
    const map = new Map<string, { uses: number; discount: number; sales: number }>()
    for await (const o of ordersBetween(payload, from, to)) {
      for (const c of (o.coupons as unknown as Doc[]) || []) {
        const code = String(c.code || '')
        const m = map.get(code) || { uses: 0, discount: 0, sales: 0 }
        m.uses++
        m.discount += toBase(o, c.amount)
        m.sales += toBase(o, o.amount)
        map.set(code, m)
      }
    }
    const rows = [...map.entries()].sort((a, b) => b[1].uses - a[1].uses).map(([code, m]) => [code, m.uses, fmt(m.discount), fmt(m.sales)])
    return {
      title: 'Coupons used',
      headers: ['Coupon', 'Times used', `Discount given (${base.code})`, `Order sales (${base.code})`],
      rows,
      summary: [{ label: 'Discount given', value: fmt(rows.reduce((t, r) => t + Number(r[2]), 0)) }],
    }
  }

  // Taxes: by tax name and rate, and by country.
  const map = new Map<string, { name: string; rate: number; country: string; orders: number; tax: number }>()
  for await (const o of ordersBetween(payload, from, to)) {
    const country = String(((o.shippingAddress as unknown as Doc | undefined)?.country || (o.billingAddress as unknown as Doc | undefined)?.country || '-') as string)
    for (const t of (o.taxLines as unknown as Doc[]) || []) {
      const key = `${t.name}|${t.rate}|${country}`
      const m = map.get(key) || { name: String(t.name), rate: Number(t.rate), country, orders: 0, tax: 0 }
      m.orders++
      m.tax += toBase(o, t.amount)
      map.set(key, m)
    }
  }
  const rows = [...map.values()].sort((a, b) => b.tax - a.tax).map((m) => [m.name, m.rate, m.country, m.orders, fmt(m.tax)])
  return {
    title: 'Taxes',
    headers: ['Tax', 'Rate %', 'Country', 'Orders', `Tax (${base.code})`],
    rows,
    summary: [{ label: `Tax collected (${base.code})`, value: fmt(rows.reduce((t, r) => t + Number(r[4]), 0)) }],
  }
}
