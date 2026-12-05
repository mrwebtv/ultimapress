import type { Endpoint, PayloadRequest } from 'payload'

import { hasRole } from '@/access/roles'
import { storeOff } from '../enabled'
import { combinations } from '../engine/pricing'
import { exportCsv, importCsv, type Kind } from '../importExport'
import { buildReport, type ReportType } from '../reports'
import { toCsv } from '../csv'
import { refundOrder } from '../refunds'
import { sendOrderConfirmation } from '../orderEmail'
import { ensureStoreDefaults } from '../setup'
import { body, fail, id, json, num, str } from './util'

type Doc = Record<string, unknown>
type ID = number | string
const idOf = (v: unknown): ID => (v && typeof v === 'object' ? (v as { id: ID }).id : (v as ID))

/** Shop staff: administrators and editors. Returns a response to send back when the caller is not allowed. */
async function staffCheck(req: PayloadRequest, adminOnly = false): Promise<Response | null> {
  const off = await storeOff(req)
  if (off) return off
  const user = req.user
  if (!user || (user as { collection?: string }).collection !== 'users') return fail('Please log in.', 401)
  if (!(adminOnly ? hasRole(user, 'admin') : hasRole(user, 'admin', 'editor'))) return fail('Not allowed.', 403)
  return null
}

/**
 * POST /api/store/admin/products/:id/generate-variants { options?: [optionId] }
 * Makes every combination of the product's attributes (or only the chosen values) that
 * does not exist yet. Prices are left empty so they follow the product until edited; each
 * variation takes the product's stock setting (Track stock, When out of stock), with no stock yet.
 */
const generateVariants: Endpoint = {
  path: '/store/admin/products/:id/generate-variants',
  method: 'post',
  handler: async (req) => {
    if (!req.user) return fail('Please log in.', 401)
    const denied = await staffCheck(req)
    if (denied) return denied
    const productId = id(req.routeParams?.id)
    if (!productId) return fail('Unknown product.', 404)
    const data = await body(req)
    const only = new Set(Array.isArray(data.options) ? (data.options as unknown[]).map((o) => String(id(o))).filter((o) => o !== 'null') : [])
    const payload = req.payload
    const product = (await payload.findByID({ collection: 'products', id: productId, depth: 0, draft: true, overrideAccess: true }).catch(() => null)) as unknown as Doc | null
    if (!product) return fail('Unknown product.', 404)
    const typeIds = ((product.variantTypes as unknown[]) || []).map(idOf)
    if (!typeIds.length) return fail('Pick the attributes first (for example Size and Colour), save, then generate.')

    const lists: Doc[][] = []
    for (const t of typeIds) {
      const res = await payload.find({ collection: 'variantOptions', where: { variantType: { equals: t } }, depth: 0, limit: 500, sort: 'order', overrideAccess: true })
      const opts = (res.docs as unknown as Doc[]).filter((o) => !only.size || only.has(String(o.id)))
      if (opts.length) lists.push(opts)
    }
    const combos = combinations(lists)
    if (combos.length > 1000) return fail(`That makes ${combos.length} variations. Pick fewer values (at most 1000 at a time).`)

    const existing = await payload.find({ collection: 'variants', where: { product: { equals: productId } }, depth: 0, limit: 5000, draft: true, overrideAccess: true })
    const have = new Set(
      (existing.docs as unknown as Doc[]).map((v) =>
        ((v.options as unknown[]) || [])
          .map((o) => String(idOf(o)))
          .sort()
          .join(','),
      ),
    )
    let created = 0
    for (const combo of combos) {
      const key = combo.map((o) => String(o.id)).sort().join(',')
      if (have.has(key)) continue
      await payload.create({
        collection: 'variants',
        overrideAccess: true,
        req,
        context: { skipProductSummary: true },
        data: {
          title: `${product.title} – ${combo.map((o) => o.label).join(' / ')}`,
          product: productId,
          options: combo.map((o) => o.id),
          enabled: true,
          // The product's own stock setting. A variation that does not track stock is always in stock.
          manageStock: Boolean(product.manageStock),
          backorders: (product.backorders as string) || 'no',
          _status: 'published',
        } as never,
      })
      have.add(key)
      created++
    }
    // One summary refresh at the end instead of one per variation.
    await payload.update({ collection: 'products', id: productId, data: { productType: 'variable' } as never, overrideAccess: true, req, draft: product._status === 'draft' })
    return json({ created, total: have.size })
  },
}

/** POST /api/store/admin/orders/:id/refund { amount (cents), items: [{itemId, quantity}], restock, reason, viaGateway } */
const refund: Endpoint = {
  path: '/store/admin/orders/:id/refund',
  method: 'post',
  handler: async (req) => {
    if (!req.user) return fail('Please log in.', 401)
    const denied = await staffCheck(req, true)
    if (denied) return denied
    const orderId = id(req.routeParams?.id)
    if (!orderId) return fail('Unknown order.', 404)
    const data = await body(req)
    const amount = num(data.amount)
    if (!Number.isFinite(amount) || amount <= 0) return fail('Enter an amount to refund.')
    const items = (Array.isArray(data.items) ? (data.items as unknown as Doc[]) : [])
      .slice(0, 200)
      .map((i) => ({ itemId: str(i.itemId, 64), quantity: Math.max(0, Math.floor(num(i.quantity) || 0)) }))
      .filter((i) => i.itemId && i.quantity > 0)
    try {
      const result = await refundOrder(
        req.payload,
        orderId,
        { amount, items, restock: data.restock !== false, reason: str(data.reason, 500), viaGateway: Boolean(data.viaGateway), user: req.user as unknown as Doc },
        req,
      )
      return json(result)
    } catch (err) {
      return fail(err instanceof Error ? err.message : 'The refund failed.')
    }
  },
}

/** POST /api/store/admin/orders/:id/resend — the order confirmation (with invoice) again. */
const resend: Endpoint = {
  path: '/store/admin/orders/:id/resend',
  method: 'post',
  handler: async (req) => {
    if (!req.user) return fail('Please log in.', 401)
    const denied = await staffCheck(req)
    if (denied) return denied
    const orderId = id(req.routeParams?.id)
    if (!orderId) return fail('Unknown order.', 404)
    const order = (await req.payload.findByID({ collection: 'orders', id: orderId, depth: 0, overrideAccess: true }).catch(() => null)) as unknown as Doc | null
    if (!order) return fail('Unknown order.', 404)
    if (!order.customerEmail) return fail('This order has no email address.')
    await sendOrderConfirmation(req.payload, order, req, { adminCopy: false })
    return json({ ok: true })
  },
}

const REPORTS: ReportType[] = ['sales', 'products', 'customers', 'coupons', 'taxes', 'stock']
const day = (v: string | null, fallback: Date, end = false) => {
  if (!v || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return fallback
  return new Date(`${v}T${end ? '23:59:59.999' : '00:00:00.000'}Z`)
}

/** GET /api/store/admin/reports?type=sales&from=2026-01-01&to=2026-01-31&format=csv */
const reports: Endpoint = {
  path: '/store/admin/reports',
  method: 'get',
  handler: async (req) => {
    if (!req.user) return fail('Please log in.', 401)
    const denied = await staffCheck(req)
    if (denied) return denied
    const url = new URL(req.url || 'http://x')
    const type = (url.searchParams.get('type') || 'sales') as ReportType
    if (!REPORTS.includes(type)) return fail('Unknown report.')
    const now = new Date()
    const to = day(url.searchParams.get('to'), now, true)
    const from = day(url.searchParams.get('from'), new Date(now.getTime() - 30 * 86400_000))
    const report = await buildReport(req.payload, type, from, to)
    if (url.searchParams.get('format') === 'csv') {
      return new Response(toCsv(report.headers, report.rows), {
        headers: {
          'Content-Type': 'text/csv; charset=utf-8',
          'Content-Disposition': `attachment; filename="${type}-${from.toISOString().slice(0, 10)}-${to.toISOString().slice(0, 10)}.csv"`,
          'Cache-Control': 'no-store',
        },
      })
    }
    return json(report)
  },
}

const KINDS: Kind[] = ['products', 'variants', 'orders', 'customers']

/** GET /api/store/admin/export?type=products */
const exportEndpoint: Endpoint = {
  path: '/store/admin/export',
  method: 'get',
  handler: async (req) => {
    if (!req.user) return fail('Please log in.', 401)
    const url = new URL(req.url || 'http://x')
    const kind = (url.searchParams.get('type') || 'products') as Kind
    // Customers and orders hold personal data: administrators only.
    const denied = await staffCheck(req, kind === 'customers' || kind === 'orders')
    if (denied) return denied
    if (!KINDS.includes(kind)) return fail('Unknown export.')
    const csv = await exportCsv(req.payload, kind)
    return new Response(csv, {
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="${kind}-${new Date().toISOString().slice(0, 10)}.csv"`,
        'Cache-Control': 'no-store',
      },
    })
  },
}

/** POST /api/store/admin/import?type=products (form with a CSV "file", or { csv }) */
const importEndpoint: Endpoint = {
  path: '/store/admin/import',
  method: 'post',
  handler: async (req) => {
    if (!req.user) return fail('Please log in.', 401)
    const denied = await staffCheck(req, true)
    if (denied) return denied
    const url = new URL(req.url || 'http://x')
    const kind = (url.searchParams.get('type') || 'products') as Kind
    if (!KINDS.includes(kind)) return fail('Unknown import.')
    const data = await body(req)
    let text = typeof data.csv === 'string' ? data.csv : ''
    const file = req.file as { data?: Buffer; size?: number } | undefined
    if (!text && file?.data) {
      if ((file.size || file.data.length) > 20 * 1024 * 1024) return fail('The file is larger than 20 MB. Split it into smaller files.')
      text = file.data.toString('utf8')
    }
    if (!text.trim()) return fail('Choose a CSV file.')
    const result = await importCsv(req.payload, kind, text, req)
    return json(result)
  },
}

/** POST /api/store/admin/setup — makes the default emails, tax classes and shipping zone if missing. */
const setup: Endpoint = {
  path: '/store/admin/setup',
  method: 'post',
  handler: async (req) => {
    if (!req.user) return fail('Please log in.', 401)
    const denied = await staffCheck(req, true)
    if (denied) return denied
    await ensureStoreDefaults(req.payload)
    return json({ ok: true })
  },
}

export const adminEndpoints: Endpoint[] = [generateVariants, refund, resend, reports, exportEndpoint, importEndpoint, setup]
