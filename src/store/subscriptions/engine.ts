/**
 * Subscriptions at work: created from paid orders, renewed on their next payment date,
 * retried when a payment fails, and changed by the customer (skip, schedule, quantity, cancel).
 *
 * Renewals run from /api/store/cron (every 10 minutes, src/instrumentation.ts). Each renewal is a
 * normal order priced by the basket engine (buildQuote, with `renewal`), so stock, tax, shipping,
 * emails and reports all work the same as for any other order.
 */
import type { Payload, PayloadRequest } from 'payload'

import { buildQuote, type Quote } from '../quote'
import { getStoreSettings } from '../settings'
import { currencyInfo } from '../engine/money'
import { sendStoreEmail } from '../email/send'
import { paymentConnector, paymentContext, type SavedPaymentMethod } from '../payments'
import { addPlan, parsePlan, planKey, planLabel, type Plan } from './plans'

type Doc = Record<string, unknown>
type ID = number | string
const idOf = (v: unknown): ID => (v && typeof v === 'object' ? (v as { id: ID }).id : (v as ID))

/** Days after a failed payment when it is tried again; after the last one the subscription is cancelled. */
export const RETRY_DAYS = [1, 3, 5]

const DAY = 86400_000
const now = () => new Date()
const iso = (d: Date) => d.toISOString()

export const subscriptionPlan = (sub: Doc): Plan => parsePlan(`${sub.every}:${sub.unit}`) || { every: 1, unit: 'month' }

/* ------------------------------------------------------------------ emails */

async function subscriptionVars(payload: Payload, sub: Doc, extra: Record<string, string> = {}) {
  const billing = (sub.billingAddress || {}) as Doc
  const name = [billing.firstName, billing.lastName].filter(Boolean).join(' ') || 'there'
  const items = ((sub.items as Doc[]) || []).map((i) => `${String(i.title || 'Item')}${Number(i.quantity) > 1 ? ` × ${i.quantity}` : ''}`).join(', ')
  const next = sub.nextPaymentAt ? new Date(String(sub.nextPaymentAt)).toLocaleDateString('en-IE', { day: 'numeric', month: 'long', year: 'numeric' }) : 'not planned'
  return {
    customer_name: String(name),
    customer_email: String(sub.customerEmail || ''),
    subscription_items: items || 'your subscription',
    subscription_schedule: planLabel(subscriptionPlan(sub)),
    next_payment: next,
    subscriptions_link: '/account/subscriptions',
    admin_link: `/admin/collections/subscriptions/${sub.id}`,
    ...extra,
  }
}

async function email(payload: Payload, event: Parameters<typeof sendStoreEmail>[1], sub: Doc, extra: Record<string, string> = {}, req?: PayloadRequest) {
  const vars = await subscriptionVars(payload, sub, extra)
  if (event === 'subscription_new') return sendStoreEmail(payload, event, { to: 'admin', vars, req })
  if (!sub.customerEmail) return false
  return sendStoreEmail(payload, event, { to: String(sub.customerEmail), vars, req })
}

/* ------------------------------------------------------------- memberships */

async function grant(payload: Payload, data: Doc, req?: PayloadRequest) {
  await payload.create({ collection: 'memberships', overrideAccess: true, req, data: data as never }).catch((err) => payload.logger.error({ err }, 'Membership could not be added'))
}

/** Memberships from one-off purchases (products with "Gives access to"). Once per order. */
export async function grantOrderMemberships(payload: Payload, order: Doc, req?: PayloadRequest) {
  if (!order.customer) return
  for (const item of (order.items as Doc[]) || []) {
    if (item.plan || !item.product) continue
    const product = (await payload.findByID({ collection: 'products', id: idOf(item.product), depth: 1, overrideAccess: true, req }).catch(() => null)) as Doc | null
    const plans = (((product?.subscription as Doc | undefined)?.membershipPlans as Doc[]) || []).filter((p) => p && typeof p === 'object')
    for (const plan of plans) {
      const days = Number(plan.lengthDays || 0)
      await grant(
        payload,
        {
          customer: idOf(order.customer),
          plan: plan.id,
          status: 'active',
          startsAt: iso(now()),
          endsAt: days > 0 ? iso(new Date(Date.now() + days * DAY)) : undefined,
          source: 'order',
          order: order.id,
        },
        req,
      )
    }
  }
}

async function grantSubscriptionMemberships(payload: Payload, sub: Doc, req?: PayloadRequest) {
  const seen = new Set<string>()
  for (const item of (sub.items as Doc[]) || []) {
    const product = (await payload.findByID({ collection: 'products', id: idOf(item.product), depth: 0, overrideAccess: true, req }).catch(() => null)) as Doc | null
    for (const planId of ((product?.subscription as Doc | undefined)?.membershipPlans as unknown[]) || []) {
      const id = String(idOf(planId))
      if (seen.has(id)) continue
      seen.add(id)
      const has = await payload.count({
        collection: 'memberships',
        where: { and: [{ subscription: { equals: sub.id } }, { plan: { equals: id } }, { status: { equals: 'active' } }] },
        overrideAccess: true,
        req,
      })
      if (!has.totalDocs) await grant(payload, { customer: idOf(sub.customer), plan: idOf(planId), status: 'active', startsAt: iso(now()), source: 'subscription', subscription: sub.id }, req)
    }
  }
}

async function endSubscriptionMemberships(payload: Payload, sub: Doc, req?: PayloadRequest) {
  const found = await payload.find({
    collection: 'memberships',
    where: { and: [{ subscription: { equals: sub.id } }, { status: { equals: 'active' } }] },
    depth: 0,
    pagination: false,
    overrideAccess: true,
    req,
  })
  for (const m of found.docs as unknown as Doc[]) {
    await payload.update({ collection: 'memberships', id: m.id as ID, data: { status: 'ended', endsAt: iso(now()) } as never, overrideAccess: true, req })
  }
}

/** True when any product in the subscription gives access to a membership plan. */
export async function grantsMembership(payload: Payload, sub: Doc, req?: PayloadRequest): Promise<boolean> {
  for (const item of (sub.items as Doc[]) || []) {
    const product = (await payload.findByID({ collection: 'products', id: idOf(item.product), depth: 0, overrideAccess: true, req }).catch(() => null)) as Doc | null
    if ((((product?.subscription as Doc | undefined)?.membershipPlans as unknown[]) || []).length) return true
  }
  return false
}

/** True when the customer has an active membership of any of these plans. */
export async function hasMembership(payload: Payload, customerId: ID | null | undefined, planIds: ID[]): Promise<boolean> {
  if (!customerId || !planIds.length) return false
  const r = await payload.count({
    collection: 'memberships',
    where: {
      and: [
        { customer: { equals: customerId } },
        { plan: { in: planIds } },
        { status: { equals: 'active' } },
        { or: [{ endsAt: { exists: false } }, { endsAt: { greater_than: iso(now()) } }] },
      ],
    },
    overrideAccess: true,
  })
  return r.totalDocs > 0
}

/* ---------------------------------------------------------------- creating */

/** Subscriptions for the subscription items of a paid order: one per schedule. Once per order. */
export async function createSubscriptionsFromOrder(payload: Payload, order: Doc, req?: PayloadRequest) {
  if (!order.customer) return []
  // One subscription per schedule; a product with a free trial gets its own (its first payment is later).
  const groups = new Map<string, Doc[]>()
  for (const item of (order.items as Doc[]) || []) {
    const plan = parsePlan(item.plan)
    if (!plan || !item.product) continue
    const product = (await payload.findByID({ collection: 'products', id: idOf(item.product), depth: 0, overrideAccess: true, req }).catch(() => null)) as Doc | null
    const s = (product?.subscription as Doc | undefined) || {}
    const trial = s.mode === 'only' ? Math.floor(Number(s.trialDays) || 0) : 0
    const key = `${planKey(plan)}|${trial}`
    groups.set(key, [...(groups.get(key) || []), item])
  }
  if (!groups.size) return []

  const connector = paymentConnector(order.paymentMethod)
  const saved = (order.savedPaymentMethod as SavedPaymentMethod | null) || null
  const renewal = connector?.offline ? 'manual' : 'automatic'
  const shipping = (order.shippingMethod as Doc | undefined) || undefined
  const created: Doc[] = []

  for (const [key, items] of groups) {
    const plan = parsePlan(key.split('|')[0])!
    let trialDays = 0
    let limit = 0
    for (const item of items) {
      const product = (await payload.findByID({ collection: 'products', id: idOf(item.product), depth: 0, overrideAccess: true, req }).catch(() => null)) as Doc | null
      const s = (product?.subscription as Doc | undefined) || {}
      if (s.mode === 'only') trialDays = Math.max(trialDays, Math.floor(Number(s.trialDays) || 0))
      const length = Math.floor(Number(s.length) || 0)
      if (length > 0) limit = limit ? Math.min(limit, length) : length
    }
    const start = now()
    const next = trialDays > 0 ? new Date(start.getTime() + trialDays * DAY) : addPlan(start, plan)
    const sub = (await payload.create({
      collection: 'subscriptions',
      overrideAccess: true,
      req,
      data: {
        status: 'active',
        every: plan.every,
        unit: plan.unit,
        items: items.map((i) => ({
          product: idOf(i.product),
          variant: i.variant ? idOf(i.variant) : undefined,
          quantity: Number(i.quantity || 1),
          title: String(i.title || ''),
          options: Array.isArray(i.chosenOptions) ? i.chosenOptions : [],
        })),
        nextPaymentAt: iso(next),
        startedAt: iso(start),
        trialEndsAt: trialDays > 0 ? iso(next) : undefined,
        paymentsMade: trialDays > 0 ? 0 : 1,
        paymentsLimit: limit || undefined,
        customer: idOf(order.customer),
        customerEmail: order.customerEmail,
        billingAddress: order.billingAddress,
        shippingAddress: order.shippingAddress,
        shippingRateId: shipping?.id,
        shippingTitle: shipping?.title,
        currency: order.currency,
        paymentMethod: order.paymentMethod,
        renewal,
        savedPayment: saved || undefined,
        paymentLabel: saved?.label,
        parentOrder: order.id,
        renewalTotal: items.reduce((s, i) => s + Number(i.total || 0) + Number(i.tax || 0), 0),
      } as never,
    })) as unknown as Doc
    created.push(sub)
    await grantSubscriptionMemberships(payload, sub, req)
    await email(payload, 'subscription_started', sub, {}, req)
    await email(payload, 'subscription_new', sub, { subscription_event: 'started' }, req)
  }
  return created
}

/* ---------------------------------------------------------------- renewing */

const toLocation = (a: unknown) => {
  const x = (a || {}) as Doc
  return x.country ? { country: String(x.country), region: String(x.state || ''), postcode: String(x.postalCode || '') } : null
}

async function renewalQuote(payload: Payload, sub: Doc, req?: PayloadRequest): Promise<Quote> {
  const customer = sub.customer
    ? ((await payload.findByID({ collection: 'customers', id: idOf(sub.customer), depth: 0, overrideAccess: true, req }).catch(() => null)) as Doc | null)
    : null
  const plan = planKey(subscriptionPlan(sub))
  return buildQuote(payload, {
    items: ((sub.items as Doc[]) || []).map((i, n) => ({
      id: `renewal-${n}`,
      product: idOf(i.product),
      variant: i.variant ? idOf(i.variant) : null,
      quantity: Number(i.quantity || 1),
      options: Array.isArray(i.options) ? (i.options as { id: string; value: string }[]) : [],
      plan,
    })),
    currency: String(sub.currency || ''),
    customer,
    email: String(sub.customerEmail || ''),
    shippingAddress: toLocation(sub.shippingAddress),
    billingAddress: toLocation(sub.billingAddress),
    shippingRateId: String(sub.shippingRateId || '') || null,
    paymentMethod: String(sub.paymentMethod || ''),
    renewal: true,
    req,
  })
}

async function createRenewalOrder(payload: Payload, sub: Doc, quote: Quote, req?: PayloadRequest): Promise<Doc> {
  const { assignInvoiceNumber } = await import('../orders')
  const connector = paymentConnector(sub.paymentMethod)
  const billing = (sub.billingAddress || {}) as Doc
  return (await payload.create({
    collection: 'orders',
    overrideAccess: true,
    req,
    context: { silent: true },
    data: {
      status: sub.renewal === 'manual' && connector?.offline ? connector.offline.status : 'pending',
      createdVia: 'renewal',
      subscription: sub.id,
      customer: idOf(sub.customer),
      customerEmail: sub.customerEmail,
      customerName: [billing.firstName, billing.lastName].filter(Boolean).join(' '),
      customerPhone: String(billing.phone || ''),
      billingAddress: sub.billingAddress,
      shippingAddress: quote.shippingRequired ? sub.shippingAddress : undefined,
      shippingMethod: quote.shipping
        ? { id: quote.shipping.id, title: quote.shipping.title, type: quote.shipping.type, pickupAddress: quote.shipping.pickupAddress || undefined }
        : undefined,
      items: quote.lines.map((l) => ({
        product: l.productId,
        variant: l.variantId || undefined,
        title: l.variantTitle ? `${l.title} – ${l.variantTitle}` : l.title,
        sku: l.sku || undefined,
        quantity: l.quantity,
        unitPrice: l.unitPrice,
        discount: l.discount,
        tax: l.tax,
        total: l.total - l.discount,
        options: l.options.map((o) => ({ label: o.label, value: o.value, extraPrice: o.extraPrice })),
        taxClass: l.taxClass,
        shippable: l.shippable,
        plan: l.plan || undefined,
      })),
      taxLines: quote.totals.taxLines.map((t) => ({ name: t.name, rate: t.rate, amount: t.amount })),
      subtotal: quote.totals.subtotal,
      discountTotal: quote.totals.discount,
      shippingTotal: quote.totals.shipping,
      shippingTax: quote.totals.shippingTax,
      taxTotal: quote.totals.tax,
      feeTotal: quote.totals.fees,
      amount: quote.totals.total,
      currency: quote.currency.code,
      exchangeRate: quote.rate,
      pricesIncludeTax: quote.pricesIncludeTax,
      paymentMethod: sub.paymentMethod,
      paymentStatus: quote.totals.total === 0 ? 'paid' : 'unpaid',
      invoiceNumber: await assignInvoiceNumber(payload),
      invoiceDate: iso(now()),
    } as never,
  })) as unknown as Doc
}

/** Charges a renewal order with the saved payment method. */
async function charge(payload: Payload, sub: Doc, order: Doc, attempt: number, req?: PayloadRequest): Promise<{ ok: boolean; error?: string }> {
  const { confirmPaid, paymentOrder } = await import('../endpoints/checkout')
  if (Number(order.amount || 0) === 0) {
    await payload.update({ collection: 'orders', id: order.id as ID, data: { status: 'processing', paymentStatus: 'paid', paidAt: iso(now()) } as never, overrideAccess: true, req })
    return { ok: true }
  }
  const connector = paymentConnector(sub.paymentMethod)
  if (!connector?.recurring) return { ok: false, error: 'This way to pay cannot renew automatically.' }
  const saved = (sub.savedPayment as SavedPaymentMethod | null) || null
  if (!saved?.methodRef) return { ok: false, error: 'No saved payment method.' }
  const settings = await getStoreSettings(payload)
  const r = await connector.recurring.charge(paymentContext(payload, settings, req), saved, paymentOrder(order), `renewal-${order.id}-${attempt}`)
  if (!r.ok) return { ok: false, error: r.error.slice(0, 300) }
  const paid = await confirmPaid(payload, order.id as ID, {
    method: connector.id,
    reference: r.reference,
    amount: Number(order.amount),
    currency: String(order.currency),
  })
  return paid.ok ? { ok: true } : { ok: false, error: String(paid.reason || 'The payment could not be recorded.') }
}

async function updateSub(payload: Payload, sub: Doc, data: Doc, req?: PayloadRequest): Promise<Doc> {
  const updated = (await payload.update({ collection: 'subscriptions', id: sub.id as ID, data: data as never, overrideAccess: true, req })) as unknown as Doc
  Object.assign(sub, updated)
  return sub
}

async function finish(payload: Payload, sub: Doc, status: 'cancelled' | 'expired', req?: PayloadRequest, note = '') {
  await updateSub(payload, sub, { status, nextPaymentAt: null, retryAt: null, pendingOrder: null }, req)
  await endSubscriptionMemberships(payload, sub, req)
  if (status === 'expired') await email(payload, 'subscription_ended', sub, {}, req)
  else await email(payload, 'subscription_cancelled', sub, { cancel_note: note }, req)
  await email(payload, 'subscription_new', sub, { subscription_event: status === 'expired' ? 'ended' : 'cancelled' }, req)
}

async function failed(payload: Payload, sub: Doc, order: Doc, error: string, req?: PayloadRequest) {
  const attempts = Number(sub.failedAttempts || 0) + 1
  if (attempts > RETRY_DAYS.length) {
    await payload.update({ collection: 'orders', id: order.id as ID, data: { status: 'failed' } as never, overrideAccess: true, req, context: { silent: true } }).catch(() => null)
    await finish(payload, sub, 'cancelled', req, 'We could not take the payment after several tries.')
    return
  }
  const retryAt = new Date(Date.now() + RETRY_DAYS[attempts - 1] * DAY)
  await updateSub(payload, sub, { status: 'on_hold', failedAttempts: attempts, retryAt: iso(retryAt), lastError: error, pendingOrder: order.id }, req)
  await email(payload, 'subscription_payment_failed', sub, { error, retry_date: retryAt.toLocaleDateString('en-IE', { day: 'numeric', month: 'long' }) }, req)
}

/** Moves the subscription on after a paid renewal. */
async function advance(payload: Payload, sub: Doc, total: number, req?: PayloadRequest) {
  const made = Number(sub.paymentsMade || 0) + 1
  const from = sub.nextPaymentAt ? new Date(String(sub.nextPaymentAt)) : now()
  let next = addPlan(from, subscriptionPlan(sub))
  // A long pause (on hold for weeks) does not leave the next date in the past.
  while (next.getTime() < Date.now()) next = addPlan(next, subscriptionPlan(sub))
  await updateSub(
    payload,
    sub,
    { status: 'active', paymentsMade: made, nextPaymentAt: iso(next), failedAttempts: 0, retryAt: null, lastError: null, pendingOrder: null, renewalTotal: total },
    req,
  )
  const limit = Number(sub.paymentsLimit || 0)
  if (limit && made >= limit) await finish(payload, sub, 'expired', req)
}

/** One subscription whose payment date (or retry) has come. */
export async function renew(payload: Payload, sub: Doc, req?: PayloadRequest): Promise<'renewed' | 'failed' | 'ended' | 'waiting'> {
  if (sub.status === 'pending_cancel') {
    await finish(payload, sub, 'cancelled', req, 'No more orders will be made.')
    return 'ended'
  }
  const limit = Number(sub.paymentsLimit || 0)
  if (limit && Number(sub.paymentsMade || 0) >= limit) {
    await finish(payload, sub, 'expired', req)
    return 'ended'
  }

  // A retry of the renewal order that failed.
  if (sub.status === 'on_hold' && sub.pendingOrder) {
    const order = (await payload.findByID({ collection: 'orders', id: idOf(sub.pendingOrder), depth: 0, overrideAccess: true, showHiddenFields: true, req }).catch(() => null)) as Doc | null
    if (order && order.paymentStatus === 'paid') {
      await advance(payload, sub, Number(order.amount || 0), req)
      return 'renewed'
    }
    if (order && order.paymentStatus === 'unpaid' && !['cancelled', 'failed'].includes(String(order.status))) {
      const r = await charge(payload, sub, order, Number(sub.failedAttempts || 0) + 1, req)
      if (r.ok) {
        await advance(payload, sub, Number(order.amount || 0), req)
        return 'renewed'
      }
      await failed(payload, sub, order, r.error || 'The payment failed.', req)
      return 'failed'
    }
  }

  const quote = await renewalQuote(payload, sub, req)
  if (!quote.lines.length || quote.errors.length) {
    const error = quote.errors[0] || 'The products in this subscription are no longer available.'
    const attempts = Number(sub.failedAttempts || 0) + 1
    if (attempts > RETRY_DAYS.length) {
      await finish(payload, sub, 'cancelled', req, error)
      return 'ended'
    }
    await updateSub(payload, sub, { status: 'on_hold', failedAttempts: attempts, retryAt: iso(new Date(Date.now() + DAY)), lastError: error }, req)
    await email(payload, 'subscription_new', sub, { subscription_event: `could not renew (${error})` }, req)
    return 'failed'
  }

  const order = await createRenewalOrder(payload, sub, quote, req)
  if (sub.renewal === 'manual') {
    // The customer pays this one themselves (bank transfer, cash on delivery): confirmation with instructions.
    const { sendOrderConfirmation } = await import('../orderEmail')
    const full = (await payload.findByID({ collection: 'orders', id: order.id as ID, depth: 0, overrideAccess: true, showHiddenFields: true, req })) as unknown as Doc
    await sendOrderConfirmation(payload, full, req)
    await advance(payload, sub, quote.totals.total, req)
    return 'renewed'
  }
  const r = await charge(payload, sub, order, 1, req)
  if (r.ok) {
    await advance(payload, sub, quote.totals.total, req)
    return 'renewed'
  }
  await failed(payload, sub, order, r.error || 'The payment failed.', req)
  return 'failed'
}

const g = globalThis as unknown as { __upSubscriptionsRunning?: boolean }

/** Renewals, retries and reminders that are due. Called by /api/store/cron. */
export async function runSubscriptions(payload: Payload) {
  const out = { renewed: 0, failed: 0, ended: 0, reminded: 0 }
  if (g.__upSubscriptionsRunning) return out
  g.__upSubscriptionsRunning = true
  try {
    const t = iso(now())
    // Up to four minutes per run (each renewal takes well under a second); the rest waits for the next run.
    const started = Date.now()
    for (let round = 0; round < 200 && Date.now() - started < 240_000; round++) {
      const due = await payload.find({
        collection: 'subscriptions',
        where: {
          or: [
            { and: [{ status: { in: ['active', 'pending_cancel'] } }, { nextPaymentAt: { less_than_equal: t } }] },
            { and: [{ status: { equals: 'on_hold' } }, { retryAt: { less_than_equal: t } }] },
          ],
        },
        sort: 'nextPaymentAt',
        depth: 0,
        limit: 25,
        overrideAccess: true,
        showHiddenFields: true,
      })
      if (!due.docs.length) break
      for (const sub of due.docs as unknown as Doc[]) {
        try {
          const r = await renew(payload, sub)
          if (r === 'renewed') out.renewed++
          else if (r === 'failed') out.failed++
          else if (r === 'ended') out.ended++
        } catch (err) {
          payload.logger.error({ err, subscription: sub.id }, 'Subscription renewal failed')
          // Out of the way until tomorrow, so one broken subscription never blocks the rest.
          await payload
            .update({ collection: 'subscriptions', id: sub.id as ID, data: { status: 'on_hold', retryAt: iso(new Date(Date.now() + DAY)), lastError: String(err instanceof Error ? err.message : err).slice(0, 300) } as never, overrideAccess: true })
            .catch(() => null)
          out.failed++
        }
      }
    }

    // Reminders before the next order.
    const s = await getStoreSettings(payload)
    const days = Number(s.subscriptionReminderDays ?? 3)
    if (days > 0) {
      const soon = await payload.find({
        collection: 'subscriptions',
        where: {
          and: [
            { status: { equals: 'active' } },
            { nextPaymentAt: { greater_than: t } },
            { nextPaymentAt: { less_than_equal: iso(new Date(Date.now() + days * DAY)) } },
          ],
        },
        depth: 0,
        limit: 100,
        overrideAccess: true,
      })
      for (const sub of soon.docs as unknown as Doc[]) {
        if (sub.upcomingNoticeFor && String(sub.upcomingNoticeFor) === String(sub.nextPaymentAt)) continue
        // A short schedule (every few days) gets no reminder: it would arrive with every order.
        const plan = subscriptionPlan(sub)
        if (plan.unit === 'day' && plan.every <= days) continue
        await payload.update({ collection: 'subscriptions', id: sub.id as ID, data: { upcomingNoticeFor: sub.nextPaymentAt } as never, overrideAccess: true })
        await email(payload, 'subscription_upcoming', sub)
        out.reminded++
      }
    }
  } finally {
    g.__upSubscriptionsRunning = false
  }
  return out
}

/* ------------------------------------------------------- order hook (paid) */

/**
 * Called from the order hook when an order becomes paid: new subscriptions and memberships for a
 * checkout order, or a paid renewal moving its subscription on (bank transfers marked paid by hand).
 */
export async function afterOrderPaid(payload: Payload, orderDoc: Doc, req?: PayloadRequest): Promise<Doc> {
  const flags: Doc = {}
  // Read again with the hidden fields (the saved payment method).
  const order = ((await payload
    .findByID({ collection: 'orders', id: orderDoc.id as ID, depth: 0, overrideAccess: true, showHiddenFields: true, req })
    .catch(() => null)) || orderDoc) as Doc
  if (order.createdVia === 'renewal') {
    if (order.subscription) {
      const sub = (await payload.findByID({ collection: 'subscriptions', id: idOf(order.subscription), depth: 0, overrideAccess: true, req }).catch(() => null)) as Doc | null
      if (sub && sub.status === 'on_hold' && sub.pendingOrder && String(idOf(sub.pendingOrder)) === String(order.id)) {
        await advance(payload, sub, Number(order.amount || 0), req)
      }
    }
    return flags
  }
  if (!order.subscriptionsCreated) {
    await createSubscriptionsFromOrder(payload, order, req)
    flags.subscriptionsCreated = true
  }
  if (!order.membershipsGranted) {
    await grantOrderMemberships(payload, order, req)
    flags.membershipsGranted = true
  }
  return flags
}

/* ------------------------------------------------------- customer changes */

export type CustomerChange =
  | { action: 'skip' }
  | { action: 'schedule'; plan: string }
  | { action: 'quantity'; item: number; quantity: number }
  | { action: 'cancel' }
  | { action: 'resume' }

/** A change the customer makes in their account. Returns an error message, or null when done. */
export async function customerChange(payload: Payload, sub: Doc, change: CustomerChange, req?: PayloadRequest): Promise<string | null> {
  const status = String(sub.status)
  const open = ['active', 'on_hold', 'pending_cancel'].includes(status)
  if (!open) return 'This subscription has ended.'

  if (change.action === 'resume') {
    if (status !== 'pending_cancel') return null
    await updateSub(payload, sub, { status: 'active' }, req)
    return null
  }
  if (change.action === 'cancel') {
    if (status === 'pending_cancel') return null
    // During a trial or after a failed payment nothing has been paid for: it stops now.
    const paidUntil = sub.nextPaymentAt && status === 'active' && Number(sub.paymentsMade || 0) > 0
    if (paidUntil) {
      await updateSub(payload, sub, { status: 'pending_cancel' }, req)
      await email(payload, 'subscription_cancelled', sub, { cancel_note: `It stays active until ${new Date(String(sub.nextPaymentAt)).toLocaleDateString('en-IE', { day: 'numeric', month: 'long', year: 'numeric' })}, and no more orders will be made.` }, req)
      await email(payload, 'subscription_new', sub, { subscription_event: 'cancelled' }, req)
    } else {
      if (sub.pendingOrder) {
        await payload.update({ collection: 'orders', id: idOf(sub.pendingOrder), data: { status: 'cancelled' } as never, overrideAccess: true, req, context: { silent: true } }).catch(() => null)
      }
      await finish(payload, sub, 'cancelled', req)
    }
    return null
  }
  if (status !== 'active') return 'Please update your payment method first.'

  if (change.action === 'skip') {
    if (!sub.nextPaymentAt) return 'There is no order to skip.'
    // Skipping a payment would give free access to members-only content.
    if (await grantsMembership(payload, sub, req)) return 'Memberships cannot skip a payment. You can cancel instead.'
    await updateSub(payload, sub, { nextPaymentAt: iso(addPlan(new Date(String(sub.nextPaymentAt)), subscriptionPlan(sub))) }, req)
    return null
  }
  if (change.action === 'schedule') {
    const plan = parsePlan(change.plan)
    if (!plan) return 'Please choose how often.'
    // Every product in the subscription must offer this schedule.
    for (const item of (sub.items as Doc[]) || []) {
      const product = (await payload.findByID({ collection: 'products', id: idOf(item.product), depth: 0, overrideAccess: true, req }).catch(() => null)) as Doc | null
      const plans = (((product?.subscription as Doc | undefined)?.plans as Doc[]) || []).map((p) => `${p.every}:${p.unit}`)
      if (!(plans.length ? plans : ['1:month']).includes(planKey(plan))) return 'This schedule is not available for these products.'
    }
    // The next order moves to the new schedule, counted from the last one.
    const last = sub.nextPaymentAt ? new Date(new Date(String(sub.nextPaymentAt)).getTime()) : now()
    const old = subscriptionPlan(sub)
    const previous = new Date(last.getTime() - (addPlan(last, old).getTime() - last.getTime()))
    let next = addPlan(previous, plan)
    if (next.getTime() < Date.now() + DAY) next = new Date(Date.now() + DAY)
    await updateSub(payload, sub, { every: plan.every, unit: plan.unit, nextPaymentAt: iso(next) }, req)
    return null
  }
  if (change.action === 'quantity') {
    const items = ((sub.items as Doc[]) || []).map((i) => ({ ...i }))
    const item = items[change.item]
    if (!item) return 'Item not found.'
    const q = Math.floor(change.quantity)
    if (!(q >= 1 && q <= 999)) return 'Please choose a quantity between 1 and 999.'
    item.quantity = q
    // Check the shop can still sell it at this quantity.
    const test = await renewalQuote(payload, { ...sub, items }, req)
    const line = test.lines[change.item]
    if (line?.error) return line.error
    await updateSub(payload, sub, { items }, req)
    return null
  }
  return 'Unknown change.'
}

/* ------------------------------------------------ change payment method */

/** What a payment connector sees when a customer saves a new payment method for a subscription. */
export function subscriptionPaymentOrder(sub: Doc) {
  return {
    id: `subscription-${sub.id}`,
    number: `subscription ${sub.id}`,
    amount: 0,
    currency: currencyInfo(String(sub.currency || 'EUR')).code,
    decimals: currencyInfo(String(sub.currency || 'EUR')).decimals,
    email: String(sub.customerEmail || ''),
  }
}

/** A new payment method was saved: keep it, and retry a failed payment straight away. */
export async function savePaymentMethod(payload: Payload, sub: Doc, saved: SavedPaymentMethod, req?: PayloadRequest) {
  await updateSub(payload, sub, { savedPayment: saved, paymentLabel: saved.label || 'Saved payment method' }, req)
  if (sub.status === 'on_hold') {
    await updateSub(payload, sub, { retryAt: iso(now()) }, req)
    await renew(payload, sub, req).catch((err) => payload.logger.error({ err }, 'Retry after a new payment method failed'))
  }
}
