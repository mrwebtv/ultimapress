import type { CollectionAfterChangeHook, Payload, PayloadRequest } from 'payload'

import { getStoreSettings } from './settings'
import { sendStoreEmail } from './email/send'

export type StockReason =
  | 'manual'
  | 'order'
  | 'refund'
  | 'cancelled'
  | 'purchase_order'
  | 'return'
  | 'import'
  | 'correction'

export const STOCK_REASONS: { label: string; value: StockReason }[] = [
  { label: 'Changed by hand', value: 'manual' },
  { label: 'Order paid', value: 'order' },
  { label: 'Refund', value: 'refund' },
  { label: 'Order cancelled', value: 'cancelled' },
  { label: 'Delivery received', value: 'purchase_order' },
  { label: 'Return received', value: 'return' },
  { label: 'Spreadsheet import', value: 'import' },
  { label: 'Stock count correction', value: 'correction' },
]

type Target = { product: number | string; variant?: number | string | null }

const idOf = (v: unknown) => (v && typeof v === 'object' ? (v as { id: number | string }).id : (v as number | string))

/**
 * Logs stock changes made by hand in the admin (or by an import) in the stock history.
 * Changes made by the store itself are logged where they happen (see adjustStock).
 */
export const logInventoryChange =
  (collection: 'products' | 'variants'): CollectionAfterChangeHook =>
  async ({ doc, previousDoc, operation, req, context }) => {
    if (context.stockLogged) return doc
    const before = operation === 'create' ? 0 : Number(previousDoc?.inventory ?? 0)
    const after = Number(doc.inventory ?? 0)
    if (before === after) return doc
    const target: Target =
      collection === 'variants' ? { product: idOf(doc.product), variant: doc.id } : { product: doc.id }
    await recordMovement(req.payload, {
      ...target,
      change: after - before,
      stockAfter: after,
      reason: (context.stockReason as StockReason) || 'manual',
      req,
    })
    await maybeLowStockAlert(req.payload, collection, doc, before, after, req)
    return doc
  }

async function recordMovement(
  payload: Payload,
  m: Target & {
    change: number
    stockAfter: number
    reason: StockReason
    order?: number | string | null
    purchaseOrder?: number | string | null
    returnRequest?: number | string | null
    note?: string
    req?: PayloadRequest
  },
) {
  const staff = m.req?.user && (m.req.user as { collection?: string }).collection === 'users' ? m.req.user.id : undefined
  await payload
    .create({
      collection: 'stock-movements',
      overrideAccess: true,
      req: m.req,
      data: {
        product: m.product,
        variant: m.variant || undefined,
        change: m.change,
        stockAfter: m.stockAfter,
        reason: m.reason,
        order: m.order || undefined,
        purchaseOrder: m.purchaseOrder || undefined,
        returnRequest: m.returnRequest || undefined,
        note: m.note,
        user: staff as number | undefined,
      } as never,
    })
    .catch((err) => payload.logger.error({ err }, 'Could not log a stock change'))
}

async function maybeLowStockAlert(
  payload: Payload,
  collection: 'products' | 'variants',
  doc: Record<string, unknown>,
  before: number,
  after: number,
  req?: PayloadRequest,
) {
  if (!doc.manageStock) return
  const settings = await getStoreSettings(payload)
  const threshold =
    typeof doc.lowStockThreshold === 'number' ? doc.lowStockThreshold : (settings.lowStockThreshold ?? 2)
  if (!(before > threshold && after <= threshold)) return
  const title = String(doc.title || doc.sku || `#${doc.id}`)
  await sendStoreEmail(payload, 'low_stock', {
    to: 'admin',
    vars: { product: title, stock: String(after), sku: String(doc.sku || ''), link: `/admin/collections/${collection}/${doc.id}` },
    req,
  })
}

/**
 * Changes the stock of a product or variation by `change` (negative to take away),
 * logs why in the stock history and sends a low stock alert when needed.
 * Products that do not track stock are left alone.
 */
export async function adjustStock(
  payload: Payload,
  args: Target & {
    change: number
    reason: StockReason
    order?: number | string | null
    purchaseOrder?: number | string | null
    returnRequest?: number | string | null
    note?: string
    req?: PayloadRequest
    /** Count it even when the product does not track stock (purchase orders) */
    force?: boolean
  },
): Promise<number | null> {
  if (!args.change) return null
  const collection = args.variant ? 'variants' : 'products'
  const id = (args.variant || args.product) as number | string
  const doc = (await payload
    .findByID({ collection, id, depth: 0, overrideAccess: true, req: args.req })
    .catch(() => null)) as Record<string, unknown> | null
  if (!doc) return null
  if (!doc.manageStock && !args.force) return null
  const before = Number(doc.inventory ?? 0)
  const after = before + args.change
  await payload.update({
    collection,
    id,
    data: { inventory: after } as never,
    depth: 0,
    overrideAccess: true,
    req: args.req,
    context: { stockLogged: true, disableRevalidate: false },
  })
  await recordMovement(payload, { ...args, stockAfter: after, change: args.change })
  await maybeLowStockAlert(payload, collection, doc, before, after, args.req)
  return after
}
