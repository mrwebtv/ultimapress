import crypto from 'crypto'
import type { Endpoint, PayloadRequest } from 'payload'

import { getServerSideURL } from '@/utilities/getURL'
import { storeOff } from '../enabled'
import { clientIp, rateLimit, tooMany } from '../access'
import { getStoreSettings } from '../settings'
import { paymentConnector, paymentContext } from '../payments'
import { customerChange, savePaymentMethod, subscriptionPaymentOrder, type CustomerChange } from '../subscriptions/engine'
import { body, currentCustomer, fail, json, num, safeEqual, str } from './util'

type Doc = Record<string, unknown>
type ID = number | string
const idOf = (v: unknown): ID => (v && typeof v === 'object' ? (v as { id: ID }).id : (v as ID))

/** The logged-in customer's own subscription, or null. */
async function ownSubscription(req: PayloadRequest) {
  const customer = await currentCustomer(req)
  if (!customer) return { customer: null, sub: null }
  const subId = Number(req.routeParams?.id)
  if (!subId) return { customer, sub: null }
  const sub = (await req.payload
    .findByID({ collection: 'subscriptions', id: subId, depth: 0, overrideAccess: true, showHiddenFields: true })
    .catch(() => null)) as unknown as Doc | null
  if (!sub || String(idOf(sub.customer)) !== String(customer.id)) return { customer, sub: null }
  return { customer, sub }
}

/** POST /api/store/account/subscriptions/:id { action, plan?, item?, quantity? } — skip, schedule, quantity, cancel, resume. */
const change: Endpoint = {
  // up-security: customers only: the handler checks the customer's own login cookie and that the subscription is theirs, and returns 401/404 otherwise.
  path: '/store/account/subscriptions/:id',
  method: 'post',
  handler: async (req) => {
    const off = await storeOff(req)
    if (off) return off
    if (!rateLimit(`subscription-change:${clientIp(req)}`, 30, 60_000)) return tooMany()
    const { customer, sub } = await ownSubscription(req)
    if (!customer) return fail('Please log in.', 401)
    if (!sub) return fail('Subscription not found.', 404)
    const data = await body(req)
    const action = str(data.action, 20)
    let c: CustomerChange
    if (action === 'skip' || action === 'cancel' || action === 'resume') c = { action }
    else if (action === 'schedule') c = { action, plan: str(data.plan, 20) }
    else if (action === 'quantity') c = { action, item: Math.floor(num(data.item)), quantity: Math.floor(num(data.quantity)) }
    else return fail('Unknown change.')
    const error = await customerChange(req.payload, sub, c)
    if (error) return fail(error)
    return json({ ok: true })
  },
}

/** POST /api/store/account/subscriptions/:id/payment — sends the customer to save a new payment method. */
const updatePayment: Endpoint = {
  // up-security: customers only: the handler checks the customer's own login cookie and that the subscription is theirs, and returns 401/404 otherwise.
  path: '/store/account/subscriptions/:id/payment',
  method: 'post',
  handler: async (req) => {
    const off = await storeOff(req)
    if (off) return off
    if (!rateLimit(`subscription-payment:${clientIp(req)}`, 10, 60_000)) return tooMany()
    const { customer, sub } = await ownSubscription(req)
    if (!customer) return fail('Please log in.', 401)
    if (!sub) return fail('Subscription not found.', 404)
    if (!['active', 'on_hold', 'pending_cancel'].includes(String(sub.status))) return fail('This subscription has ended.')
    const connector = paymentConnector(sub.paymentMethod)
    if (!connector?.recurring?.update) return fail('The payment method for this subscription cannot be changed online. Please contact us.')
    const settings = await getStoreSettings(req.payload)
    // A one-time key in the return address, so only this attempt can complete.
    const nonce = crypto.randomBytes(24).toString('hex')
    const site = getServerSideURL()
    try {
      const started = await connector.recurring.update(paymentContext(req.payload, settings, req), subscriptionPaymentOrder(sub), (sub.savedPayment as never) || null, {
        returnUrl: `${site}/api/store/subscriptions/${sub.id}/payment-return?key=${nonce}`,
        cancelUrl: `${site}/account/subscriptions`,
      })
      if (!started?.redirect || !/^https:\/\//.test(started.redirect)) throw new Error('No payment page.')
      await req.payload.update({
        collection: 'subscriptions',
        id: sub.id as ID,
        data: { savedPayment: { ...((sub.savedPayment as Doc) || {}), pendingSession: started.session, pendingKey: nonce } } as never,
        overrideAccess: true,
      })
      return json({ redirect: started.redirect })
    } catch (err) {
      req.payload.logger.error({ err }, 'Could not start a payment method change')
      return fail('The payment page could not be opened. Please try again.', 502)
    }
  },
}

/** GET /api/store/subscriptions/:id/payment-return — back from saving a new payment method. */
const paymentReturn: Endpoint = {
  path: '/store/subscriptions/:id/payment-return',
  method: 'get',
  handler: async (req) => {
    const off = await storeOff(req)
    if (off) return off
    const back = (to: string) => new Response(null, { status: 303, headers: { Location: to, 'Cache-Control': 'no-store' } })
    const url = new URL(req.url || '', 'http://localhost')
    const key = url.searchParams.get('key') || ''
    const sub = (await req.payload
      .findByID({ collection: 'subscriptions', id: Number(req.routeParams?.id) || 0, depth: 0, overrideAccess: true, showHiddenFields: true })
      .catch(() => null)) as unknown as Doc | null
    const pending = (sub?.savedPayment || {}) as Doc
    if (!sub || !/^[a-f0-9]{48}$/.test(key) || !pending.pendingKey || !safeEqual(String(pending.pendingKey), key)) return back('/account/subscriptions?payment=error')
    const connector = paymentConnector(sub.paymentMethod)
    if (!connector?.confirmReturn) return back('/account/subscriptions?payment=error')
    try {
      const settings = await getStoreSettings(req.payload)
      const done = await connector.confirmReturn(paymentContext(req.payload, settings, req), {
        session: String(pending.pendingSession || ''),
        params: url.searchParams,
        order: subscriptionPaymentOrder(sub),
      })
      if (!done?.saved?.methodRef) return back('/account/subscriptions?payment=error')
      await savePaymentMethod(req.payload, sub, done.saved, req)
      return back('/account/subscriptions?payment=updated')
    } catch (err) {
      req.payload.logger.error({ err }, 'Could not save the new payment method')
      return back('/account/subscriptions?payment=error')
    }
  },
}

export const subscriptionEndpoints: Endpoint[] = [change, updatePayment, paymentReturn]
