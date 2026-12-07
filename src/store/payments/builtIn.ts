/**
 * The built-in payment connectors: Stripe, PayPal, bank transfer and cash on delivery.
 * Each one is a PaymentConnector (./types.ts), exactly like a connector a site adds itself.
 */
import type { PaymentConnector } from './types'
import {
  paypalCapture,
  paypalCreateOrder,
  paypalRefund,
  stripeChargeSaved,
  stripeCreateSession,
  stripeGetSession,
  stripeRefund,
  verifyStripeSignature,
} from './gateways'

type Doc = Record<string, unknown>

export const stripeConnector: PaymentConnector = {
  id: 'stripe',
  label: 'Card (Stripe)',
  title: ({ settings: s }) => (s.stripeEnabled && s.stripeSecretKey ? s.stripeTitle || 'Card' : null),

  async start({ settings }, order, o) {
    const session = await stripeCreateSession(settings, {
      orderId: order.id,
      orderNumber: order.number,
      amount: order.amount,
      currency: order.currency,
      email: order.email,
      // Stripe puts the session ID in place of {CHECKOUT_SESSION_ID}.
      successUrl: `${o.returnUrl}&session={CHECKOUT_SESSION_ID}`,
      cancelUrl: o.cancelUrl,
      save: o.saveForRenewals,
    })
    return { redirect: session.url, session: session.id }
  },

  async confirmReturn({ settings }, { session, params, order }) {
    const id = params.get('session') || ''
    if (!id || id !== session) return null
    const s = await stripeGetSession(settings, id)
    if (!s.paid || s.orderId !== order.id) return null
    return {
      orderId: s.orderId,
      reference: s.setup ? `setup:${id}` : s.paymentIntent,
      amount: s.setup ? 0 : s.amount,
      currency: s.setup ? order.currency : s.currency,
      saved: s.saved,
    }
  },

  async webhook({ settings }, { body, headers }) {
    const secret = settings.stripeWebhookSecret?.trim() || ''
    if (!secret || !verifyStripeSignature(body, headers.get('stripe-signature'), secret)) return 'invalid'
    let event: Doc
    try {
      event = JSON.parse(body)
    } catch {
      return 'invalid'
    }
    if (event.type !== 'checkout.session.completed' && event.type !== 'checkout.session.async_payment_succeeded') return []
    const session = ((event.data as Doc | undefined)?.object || {}) as Doc
    if (session.mode === 'setup' || session.payment_status !== 'paid') return []
    // Read it back from Stripe, so the saved payment method comes with it.
    const s = await stripeGetSession(settings, String(session.id))
    if (!s.paid || !s.orderId) return []
    return [{ orderId: s.orderId, reference: s.paymentIntent || String(session.id), amount: s.amount, currency: s.currency, saved: s.saved, session: String(session.id) }]
  },

  refund: ({ settings }, a) => stripeRefund(settings, a.reference, a.amount, a.key),

  recurring: {
    async charge({ settings }, saved, order, key) {
      if (!saved.customerRef) return { ok: false, error: 'No Stripe customer saved for this subscription.' }
      return stripeChargeSaved(settings, {
        customer: saved.customerRef,
        paymentMethod: saved.methodRef,
        amount: order.amount,
        currency: order.currency,
        orderId: order.id,
        description: `Order ${order.number}`,
        key,
      })
    },
    async update({ settings }, order, saved, o) {
      const session = await stripeCreateSession(settings, {
        orderId: order.id,
        orderNumber: order.number,
        amount: 0,
        currency: order.currency,
        email: order.email,
        successUrl: `${o.returnUrl}&session={CHECKOUT_SESSION_ID}`,
        cancelUrl: o.cancelUrl,
        customer: saved?.customerRef,
        key: `update-${order.id}-${Date.now()}`,
      })
      return { redirect: session.url, session: session.id }
    },
  },
}

const PAYPAL_CURRENCIES = ['EUR', 'USD', 'GBP', 'CAD', 'AUD', 'NZD', 'CHF', 'SEK', 'NOK', 'DKK', 'PLN', 'CZK', 'HUF', 'JPY', 'SGD', 'HKD', 'MXN', 'BRL']

export const paypalConnector: PaymentConnector = {
  id: 'paypal',
  label: 'PayPal',
  title: ({ settings: s }) => (s.paypalEnabled && s.paypalClientId && s.paypalSecret ? s.paypalTitle || 'PayPal' : null),
  currencies: PAYPAL_CURRENCIES,

  async start({ settings }, order, o) {
    const pp = await paypalCreateOrder(settings, {
      orderId: order.id,
      orderNumber: order.number,
      amount: order.amount,
      currency: order.currency,
      decimals: order.decimals,
      returnUrl: o.returnUrl,
      cancelUrl: o.cancelUrl,
    })
    return { redirect: pp.url, session: pp.id }
  },

  async confirmReturn({ settings }, { session, params, order }) {
    const token = params.get('token') || ''
    if (!token || token !== session) return null
    const cap = await paypalCapture(settings, token, order.decimals)
    if (!cap.completed || cap.orderId !== order.id) return null
    return { orderId: cap.orderId, reference: cap.captureId, amount: cap.amount, currency: cap.currency }
  },

  refund: ({ settings }, a) => paypalRefund(settings, a.reference, a.amount, a.currency, a.decimals, a.key),
}

export const bankConnector: PaymentConnector = {
  id: 'bank',
  label: 'Bank transfer',
  title: ({ settings: s }) => (s.bankEnabled ? s.bankTitle || 'Bank transfer' : null),
  offline: { status: 'on_hold' },
}

export const codConnector: PaymentConnector = {
  id: 'cod',
  label: 'Cash on delivery',
  title: ({ settings: s }) => (s.codEnabled ? s.codTitle || 'Cash on delivery' : null),
  offline: { status: 'processing' },
}

export const BUILT_IN_CONNECTORS: PaymentConnector[] = [stripeConnector, paypalConnector, bankConnector, codConnector]
