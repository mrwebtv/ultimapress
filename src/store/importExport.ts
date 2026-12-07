import crypto from 'crypto'
import { paymentConnector } from './payments'
import type { Payload, PayloadRequest, Where } from 'payload'

import { toCsv, parseCsv } from './csv'
import { currencyInfo, toMajor } from './engine/money'

type Doc = Record<string, unknown>
type ID = number | string
const idOf = (v: unknown): ID => (v && typeof v === 'object' ? (v as { id: ID }).id : (v as ID))

export type Kind = 'products' | 'variants' | 'orders' | 'customers'

async function* all(payload: Payload, collection: 'products' | 'variants' | 'orders' | 'customers', depth = 1) {
  let page = 1
  for (;;) {
    const res = await payload.find({ collection, depth, limit: 250, page, overrideAccess: true, ...(collection === 'products' || collection === 'variants' ? { draft: true } : {}) })
    for (const d of res.docs as unknown as Doc[]) yield d
    if (!res.hasNextPage) break
    page++
  }
}

const slugs = (v: unknown) =>
  ((v as unknown[]) || [])
    .map((x) => (x && typeof x === 'object' ? String((x as unknown as Doc).slug || (x as unknown as Doc).title || '') : ''))
    .filter(Boolean)
    .join('|')

const bool = (v: string | undefined) => /^(1|yes|true|y|x)$/i.test((v || '').trim())
const number = (v: string | undefined) => {
  const t = (v || '').trim().replace(',', '.')
  if (!t) return undefined
  const n = Number(t)
  return Number.isFinite(n) ? n : undefined
}
const slugify = (v: string) =>
  v
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 120)

export async function exportCsv(payload: Payload, kind: Kind): Promise<string> {
  if (kind === 'products') {
    const headers = ['id', 'type', 'title', 'slug', 'status', 'sku', 'barcode', 'price', 'sale_price', 'sale_start', 'sale_end', 'track_stock', 'stock', 'backorders', 'weight', 'length', 'width', 'height', 'categories', 'brand', 'tags', 'tax_class', 'featured', 'short_description', 'cost_price']
    const rows: unknown[][] = []
    for await (const p of all(payload, 'products')) {
      rows.push([p.id, p.productType, p.title, p.slug, p._status, p.sku, p.barcode, p.price, p.salePrice, p.saleStart, p.saleEnd, p.manageStock ? 'yes' : 'no', p.inventory, p.backorders, p.weight, p.length, p.width, p.height, slugs(p.categories), (p.brand as unknown as Doc | null)?.slug || '', slugs(p.tags), p.taxClass, p.featured ? 'yes' : 'no', p.shortDescription, p.costPrice])
    }
    return toCsv(headers, rows)
  }
  if (kind === 'variants') {
    const headers = ['id', 'product_slug', 'product_sku', 'title', 'options', 'sku', 'barcode', 'price', 'sale_price', 'track_stock', 'stock', 'backorders', 'weight', 'for_sale', 'cost_price']
    const rows: unknown[][] = []
    for await (const v of all(payload, 'variants', 2)) {
      const product = v.product as unknown as Doc | null
      const options = ((v.options as unknown as Doc[]) || [])
        .map((o) => `${(o.variantType as unknown as Doc | undefined)?.label || ''}:${o.label || ''}`)
        .join('|')
      rows.push([v.id, product?.slug || '', product?.sku || '', v.title, options, v.sku, v.barcode, v.price, v.salePrice, v.manageStock ? 'yes' : 'no', v.inventory, v.backorders, v.weight, v.enabled === false ? 'no' : 'yes', v.costPrice])
    }
    return toCsv(headers, rows)
  }
  if (kind === 'customers') {
    const headers = ['id', 'email', 'name', 'phone', 'group', 'reward_points', 'accepts_marketing', 'created']
    const rows: unknown[][] = []
    for await (const c of all(payload, 'customers')) {
      rows.push([c.id, c.email, c.name, c.phone, (c.group as unknown as Doc | null)?.title || '', c.rewardPoints, c.acceptsMarketing ? 'yes' : 'no', c.createdAt])
    }
    return toCsv(headers, rows)
  }
  const headers = ['order_number', 'date', 'status', 'payment_status', 'payment_method', 'customer_name', 'email', 'phone', 'country', 'items', 'currency', 'subtotal', 'discount', 'shipping', 'tax', 'total', 'refunded', 'coupons', 'tracking']
  const rows: unknown[][] = []
  for await (const o of all(payload, 'orders', 0)) {
    const cur = currencyInfo(String(o.currency || 'EUR'))
    const m = (v: unknown) => toMajor(Number(v || 0), cur)
    const items = ((o.items as unknown as Doc[]) || []).map((i) => `${i.quantity} x ${i.title}${i.sku ? ` (${i.sku})` : ''}`).join(' | ')
    const country = ((o.shippingAddress as unknown as Doc | undefined)?.country || (o.billingAddress as unknown as Doc | undefined)?.country || '') as string
    rows.push([o.orderNumber, o.createdAt, o.status, o.paymentStatus, o.paymentMethod, o.customerName, o.customerEmail, o.customerPhone, country, items, cur.code, m(o.subtotal), m(o.discountTotal), m(o.shippingTotal), m(o.taxTotal), m(o.amount), m(o.refundedTotal), ((o.coupons as unknown as Doc[]) || []).map((c) => c.code).join('|'), o.trackingNumber])
  }
  return toCsv(headers, rows)
}

async function findOrCreate(payload: Payload, collection: 'product-categories' | 'brands' | 'product-tags', name: string, req?: PayloadRequest): Promise<ID | null> {
  const value = name.trim()
  if (!value) return null
  const slug = slugify(value)
  const found = await payload.find({ collection, where: { or: [{ slug: { equals: slug } }, { title: { equals: value } }] }, limit: 1, depth: 0, overrideAccess: true, req })
  if (found.docs[0]) return found.docs[0].id as ID
  const created = await payload.create({ collection, data: { title: value, slug } as never, overrideAccess: true, req })
  return created.id as ID
}

export type ImportResult = { created: number; updated: number; skipped: number; errors: string[] }

/** Imports a CSV made like the export (only the columns present are changed). */
export async function importCsv(payload: Payload, kind: Kind, text: string, req?: PayloadRequest): Promise<ImportResult> {
  const rows = parseCsv(text)
  const result: ImportResult = { created: 0, updated: 0, skipped: 0, errors: [] }
  const ctx = { stockReason: 'import' }
  let n = 1
  for (const r of rows.slice(0, 50_000)) {
    n++
    try {
      if (kind === 'products') {
        const data: Doc = {}
        if (r.title !== undefined && r.title !== '') data.title = r.title
        if (r.type) data.productType = r.type
        if (r.slug) data.slug = slugify(r.slug)
        for (const [col, field] of [['sku', 'sku'], ['barcode', 'barcode'], ['tax_class', 'taxClass'], ['short_description', 'shortDescription'], ['backorders', 'backorders']] as const) if (r[col] !== undefined) data[field] = r[col] || null
        for (const [col, field] of [['price', 'price'], ['sale_price', 'salePrice'], ['stock', 'inventory'], ['weight', 'weight'], ['length', 'length'], ['width', 'width'], ['height', 'height'], ['cost_price', 'costPrice']] as const) if (r[col] !== undefined) data[field] = number(r[col]) ?? null
        for (const [col, field] of [['sale_start', 'saleStart'], ['sale_end', 'saleEnd']] as const) if (r[col] !== undefined) data[field] = r[col] ? new Date(r[col]).toISOString() : null
        if (r.track_stock !== undefined) data.manageStock = bool(r.track_stock)
        if (r.featured !== undefined) data.featured = bool(r.featured)
        if (r.categories !== undefined) data.categories = (await Promise.all(r.categories.split('|').map((c) => findOrCreate(payload, 'product-categories', c, req)))).filter(Boolean)
        if (r.tags !== undefined) data.tags = (await Promise.all(r.tags.split('|').map((c) => findOrCreate(payload, 'product-tags', c, req)))).filter(Boolean)
        if (r.brand !== undefined) data.brand = (await findOrCreate(payload, 'brands', r.brand, req)) || null
        const status = r.status === 'published' || r.status === 'draft' ? r.status : undefined
        let existing: Doc | null = null
        const where: Where | null = r.id && /^\d+$/.test(r.id) ? { id: { equals: Number(r.id) } } : r.sku ? { sku: { equals: r.sku } } : r.slug ? { slug: { equals: slugify(r.slug) } } : null
        if (where) existing = ((await payload.find({ collection: 'products', where, limit: 1, depth: 0, overrideAccess: true, draft: true, req })).docs[0] as unknown as Doc) || null
        if (existing) {
          await payload.update({ collection: 'products', id: existing.id as ID, data: { ...data, ...(status ? { _status: status } : {}) } as never, overrideAccess: true, req, context: ctx, draft: status === 'draft' })
          result.updated++
        } else {
          if (!data.title) throw new Error('title is needed for a new product')
          await payload.create({ collection: 'products', data: { productType: 'simple', ...data, _status: status || 'published' } as never, overrideAccess: true, req, context: ctx, draft: status === 'draft' })
          result.created++
        }
      } else if (kind === 'variants') {
        const product = ((await payload.find({
          collection: 'products',
          where: r.product_slug ? { slug: { equals: slugify(r.product_slug) } } : { sku: { equals: r.product_sku || '-' } },
          limit: 1,
          depth: 0,
          overrideAccess: true,
          draft: true,
          req,
        })).docs[0] as unknown as Doc) || null
        if (!product) throw new Error('product not found (product_slug or product_sku)')
        // Attributes like "Size:M|Colour:Red", made if they do not exist yet.
        const optionIds: ID[] = []
        const typeIds = new Set(((product.variantTypes as unknown[]) || []).map(idOf).map(String))
        for (const pair of (r.options || '').split('|').map((p) => p.trim()).filter(Boolean)) {
          const [typeLabel, valueLabel] = pair.split(':').map((x) => x.trim())
          if (!typeLabel || !valueLabel) continue
          const typeName = slugify(typeLabel)
          let type = ((await payload.find({ collection: 'variantTypes', where: { name: { equals: typeName } }, limit: 1, depth: 0, overrideAccess: true, req })).docs[0] as unknown as Doc) || null
          if (!type) type = (await payload.create({ collection: 'variantTypes', data: { label: typeLabel, name: typeName } as never, overrideAccess: true, req })) as unknown as Doc
          typeIds.add(String(type.id))
          let option = ((await payload.find({ collection: 'variantOptions', where: { and: [{ variantType: { equals: type.id } }, { label: { equals: valueLabel } }] }, limit: 1, depth: 0, overrideAccess: true, req })).docs[0] as unknown as Doc) || null
          if (!option) option = (await payload.create({ collection: 'variantOptions', data: { variantType: type.id, label: valueLabel, value: slugify(valueLabel) } as never, overrideAccess: true, req })) as unknown as Doc
          optionIds.push(option.id as ID)
        }
        if (product.productType !== 'variable' || typeIds.size !== ((product.variantTypes as unknown[]) || []).length) {
          await payload.update({ collection: 'products', id: product.id as ID, data: { productType: 'variable', variantTypes: [...typeIds].map(Number) } as never, overrideAccess: true, req, draft: product._status === 'draft' })
        }
        const data: Doc = { product: product.id }
        if (optionIds.length) data.options = optionIds
        if (r.title) data.title = r.title
        for (const [col, field] of [['sku', 'sku'], ['barcode', 'barcode'], ['backorders', 'backorders']] as const) if (r[col] !== undefined) data[field] = r[col] || null
        for (const [col, field] of [['price', 'price'], ['sale_price', 'salePrice'], ['stock', 'inventory'], ['weight', 'weight'], ['cost_price', 'costPrice']] as const) if (r[col] !== undefined) data[field] = number(r[col]) ?? null
        if (r.track_stock !== undefined) data.manageStock = bool(r.track_stock)
        if (r.for_sale !== undefined) data.enabled = bool(r.for_sale)
        const where: Where | null = r.id && /^\d+$/.test(r.id) ? { id: { equals: Number(r.id) } } : r.sku ? { sku: { equals: r.sku } } : null
        const existing = where ? (((await payload.find({ collection: 'variants', where, limit: 1, depth: 0, overrideAccess: true, draft: true, req })).docs[0] as unknown as Doc) || null) : null
        if (existing) {
          await payload.update({ collection: 'variants', id: existing.id as ID, data: data as never, overrideAccess: true, req, context: ctx })
          result.updated++
        } else {
          if (!optionIds.length) throw new Error('options are needed for a new variation, e.g. Size:M|Colour:Red')
          await payload.create({ collection: 'variants', data: { ...data, _status: 'published' } as never, overrideAccess: true, req, context: ctx })
          result.created++
        }
      } else if (kind === 'customers') {
        const email = (r.email || '').trim().toLowerCase()
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('a valid email is needed')
        const data: Doc = {}
        if (r.name !== undefined) data.name = r.name
        if (r.phone !== undefined) data.phone = r.phone
        if (r.accepts_marketing !== undefined) data.acceptsMarketing = bool(r.accepts_marketing)
        if (r.group) {
          const g = (await payload.find({ collection: 'customer-groups', where: { title: { equals: r.group } }, limit: 1, depth: 0, overrideAccess: true, req })).docs[0] as unknown as Doc | undefined
          data.group = g ? g.id : (await payload.create({ collection: 'customer-groups', data: { title: r.group }, overrideAccess: true, req })).id
        }
        const existing = (await payload.find({ collection: 'customers', where: { email: { equals: email } }, limit: 1, depth: 0, overrideAccess: true, req })).docs[0] as unknown as Doc | undefined
        if (existing) {
          await payload.update({ collection: 'customers', id: existing.id as ID, data: data as never, overrideAccess: true, req })
          result.updated++
        } else {
          // A random password: imported customers choose their own with "Forgot password".
          await payload.create({ collection: 'customers', data: { ...data, email, password: crypto.randomBytes(24).toString('hex') } as never, overrideAccess: true, req })
          result.created++
        }
      } else {
        // Orders: recorded as history (no stock, emails or payments).
        const number = (r.order_number || '').trim()
        if (!number) throw new Error('order_number is needed')
        const exists = await payload.count({ collection: 'orders', where: { orderNumber: { equals: number } }, overrideAccess: true, req })
        if (exists.totalDocs) {
          result.skipped++
          continue
        }
        const cur = currencyInfo(r.currency || 'EUR')
        const minor = (v?: string) => Math.round((number_(v) || 0) * 10 ** cur.decimals)
        const items = (r.items || '')
          .split('|')
          .map((s) => s.trim())
          .filter(Boolean)
          .map((s) => {
            const m = /^(\d+)\s*x\s*(.+?)(?:\s*\(([^)]+)\))?$/i.exec(s)
            return m ? { quantity: Number(m[1]), title: m[2], sku: m[3] || undefined } : { quantity: 1, title: s }
          })
        const statuses = ['pending', 'on_hold', 'processing', 'shipped', 'completed', 'cancelled', 'refunded', 'failed']
        await payload.create({
          collection: 'orders',
          overrideAccess: true,
          req,
          context: { orderEffects: true },
          data: {
            orderNumber: number,
            createdVia: 'import',
            status: statuses.includes(r.status) ? r.status : 'completed',
            paymentStatus: ['unpaid', 'paid', 'partially_refunded', 'refunded'].includes(r.payment_status) ? r.payment_status : 'paid',
            paymentMethod: ['free', 'manual'].includes(r.payment_method) || paymentConnector(r.payment_method) ? r.payment_method : 'manual',
            customerName: r.customer_name,
            customerEmail: (r.email || '').toLowerCase() || undefined,
            customerPhone: r.phone,
            billingAddress: r.country ? { country: r.country.toUpperCase().slice(0, 2) } : undefined,
            items,
            currency: cur.code,
            subtotal: minor(r.subtotal),
            discountTotal: minor(r.discount),
            shippingTotal: minor(r.shipping),
            taxTotal: minor(r.tax),
            amount: minor(r.total),
            refundedTotal: minor(r.refunded),
            trackingNumber: r.tracking || undefined,
            // Already happened in the old shop: never take stock or send emails again.
            stockReduced: true,
            couponsCounted: true,
            pointsAwarded: true,
            downloadsGranted: true,
            giftCardsIssued: true,
            salesCounted: true,
          } as never,
        })
        result.created++
      }
    } catch (err) {
      result.errors.push(`Row ${n}: ${err instanceof Error ? err.message : String(err)}`)
      if (result.errors.length > 200) break
    }
  }
  return result
}

const number_ = number
