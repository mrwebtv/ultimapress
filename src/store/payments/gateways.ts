import crypto from 'crypto'

import type { StoreSettingsData } from '../settings'

/**
 * Stripe and PayPal, called over HTTPS with the keys from Store settings (server only).
 * Card details never touch this site: customers pay on Stripe's or PayPal's own page.
 */

type Json = Record<string, unknown>

/* ---------------------------------- Stripe --------------------------------- */

function form(data: Record<string, unknown>, prefix = ''): string[] {
  const out: string[] = []
  for (const [k, v] of Object.entries(data)) {
    if (v === undefined || v === null) continue
    const key = prefix ? `${prefix}[${k}]` : k
    if (typeof v === 'object') out.push(...form(v as Record<string, unknown>, key))
    else out.push(`${encodeURIComponent(key)}=${encodeURIComponent(String(v))}`)
  }
  return out
}

export async function stripe(s: StoreSettingsData, method: 'GET' | 'POST', path: string, body?: Record<string, unknown>, idempotencyKey?: string): Promise<Json> {
  const key = s.stripeSecretKey?.trim()
  if (!key) throw new Error('Stripe is not set up.')
  const res = await fetch(`https://api.stripe.com/v1${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${key}`,
      'Content-Type': 'application/x-www-form-urlencoded',
      ...(idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : {}),
    },
    body: body ? form(body).join('&') : undefined,
    signal: AbortSignal.timeout(20_000),
  })
  const json = (await res.json().catch(() => ({}))) as Json
  if (!res.ok) throw new Error(((json.error as Json | undefined)?.message as string) || `Stripe error ${res.status}`)
  return json
}

/** A Stripe Checkout page for the whole order total (one line, so totals always match the order). */
/**
 * A Stripe Checkout page for the whole order total (one line, so totals always match the order).
 * With `save`, the payment method is kept for subscription renewals; with nothing to pay
 * (a free trial, or Change card), the page only saves the payment method.
 */
export async function stripeCreateSession(
  s: StoreSettingsData,
  args: {
    orderId: string | number
    orderNumber: string
    amount: number
    currency: string
    email: string
    successUrl: string
    cancelUrl: string
    save?: boolean
    customer?: string
    /** Idempotency key; defaults to one per order and amount. */
    key?: string
  },
) {
  const who = args.customer ? { customer: args.customer } : { customer_email: args.email }
  const common = {
    ...who,
    client_reference_id: String(args.orderId),
    success_url: args.successUrl,
    cancel_url: args.cancelUrl,
    metadata: { orderId: String(args.orderId) },
  }
  const body =
    args.amount === 0
      ? {
          ...common,
          mode: 'setup',
          currency: args.currency.toLowerCase(),
          ...(args.customer ? {} : { customer_creation: 'always' }),
          setup_intent_data: { metadata: { orderId: String(args.orderId) }, description: `Order ${args.orderNumber}` },
        }
      : {
          ...common,
          mode: 'payment',
          ...(args.save && !args.customer ? { customer_creation: 'always' } : {}),
          payment_intent_data: {
            metadata: { orderId: String(args.orderId) },
            description: `Order ${args.orderNumber}`,
            ...(args.save ? { setup_future_usage: 'off_session' } : {}),
          },
          line_items: {
            0: {
              quantity: 1,
              price_data: { currency: args.currency.toLowerCase(), unit_amount: args.amount, product_data: { name: `Order ${args.orderNumber}` } },
            },
          },
        }
  const session = await stripe(s, 'POST', '/checkout/sessions', body, args.key || `checkout-${args.orderId}-${args.amount}${args.save ? '-save' : ''}`)
  return { id: String(session.id), url: String(session.url) }
}

const methodLabel = (pm: Json | undefined) => {
  if (!pm) return undefined
  const card = pm.card as Json | undefined
  if (card) return `${String(card.brand || 'Card').replace(/^./, (c) => c.toUpperCase())} ending ${String(card.last4 || '')}`
  const sepa = pm.sepa_debit as Json | undefined
  if (sepa) return `Bank account ending ${String(sepa.last4 || '')}`
  if (pm.type === 'paypal') return 'PayPal'
  return String(pm.type || 'Saved payment method')
}

export async function stripeGetSession(s: StoreSettingsData, id: string) {
  const session = await stripe(
    s,
    'GET',
    `/checkout/sessions/${encodeURIComponent(id)}?expand[]=payment_intent.payment_method&expand[]=setup_intent.payment_method`,
  )
  const pi = (typeof session.payment_intent === 'object' ? session.payment_intent : null) as Json | null
  const si = (typeof session.setup_intent === 'object' ? session.setup_intent : null) as Json | null
  const pm = ((pi?.payment_method || si?.payment_method) ?? null) as Json | string | null
  const pmObj = pm && typeof pm === 'object' ? pm : undefined
  const pmId = pmObj ? String(pmObj.id || '') : pm ? String(pm) : ''
  const customer = String((typeof session.customer === 'object' ? (session.customer as Json | null)?.id : session.customer) || '')
  return {
    paid: session.payment_status === 'paid' || (session.mode === 'setup' && si?.status === 'succeeded'),
    setup: session.mode === 'setup',
    amount: Number(session.amount_total || 0),
    currency: String(session.currency || '').toUpperCase(),
    paymentIntent: String(pi?.id || session.payment_intent || ''),
    orderId: String((session.metadata as Json | undefined)?.orderId || session.client_reference_id || ''),
    saved: pmId && customer && (session.mode === 'setup' || pi?.setup_future_usage) ? { customerRef: customer, methodRef: pmId, label: methodLabel(pmObj) } : undefined,
  }
}

/** Charges a saved payment method for a renewal (merchant-initiated, customer not present). */
export async function stripeChargeSaved(
  s: StoreSettingsData,
  args: { customer: string; paymentMethod: string; amount: number; currency: string; orderId: string; description: string; key: string },
) {
  try {
    const pi = await stripe(
      s,
      'POST',
      '/payment_intents',
      {
        amount: args.amount,
        currency: args.currency.toLowerCase(),
        customer: args.customer,
        payment_method: args.paymentMethod,
        off_session: true,
        confirm: true,
        description: args.description,
        metadata: { orderId: args.orderId },
      },
      args.key,
    )
    if (pi.status === 'succeeded') return { ok: true as const, reference: String(pi.id) }
    return { ok: false as const, error: `Payment ${String(pi.status)}`, customerNeeded: pi.status === 'requires_action' }
  } catch (err) {
    const message = err instanceof Error ? err.message : 'The payment failed.'
    return { ok: false as const, error: message, customerNeeded: /authenticat|requires_action/i.test(message) }
  }
}

export async function stripeRefund(s: StoreSettingsData, paymentIntent: string, amount: number, key: string) {
  const refund = await stripe(s, 'POST', '/refunds', { payment_intent: paymentIntent, amount }, key)
  return String(refund.id)
}

/** Checks the Stripe-Signature header (HMAC-SHA256, 5 minute tolerance). */
export function verifyStripeSignature(payloadText: string, header: string | null, secret: string): boolean {
  if (!header || !secret) return false
  const parts = Object.fromEntries(
    header.split(',').map((p) => {
      const i = p.indexOf('=')
      return [p.slice(0, i).trim(), p.slice(i + 1).trim()]
    }),
  ) as Record<string, string>
  const t = Number(parts.t)
  if (!t || Math.abs(Date.now() / 1000 - t) > 300) return false
  const expected = crypto.createHmac('sha256', secret).update(`${t}.${payloadText}`).digest('hex')
  const signatures = header
    .split(',')
    .filter((p) => p.trim().startsWith('v1='))
    .map((p) => p.trim().slice(3))
  return signatures.some((sig) => {
    const a = Buffer.from(sig, 'hex')
    const b = Buffer.from(expected, 'hex')
    return a.length === b.length && crypto.timingSafeEqual(a, b)
  })
}

/* ---------------------------------- PayPal --------------------------------- */

const paypalBase = (s: StoreSettingsData) => (s.paypalSandbox === false ? 'https://api-m.paypal.com' : 'https://api-m.sandbox.paypal.com')

async function paypalToken(s: StoreSettingsData): Promise<string> {
  const id = s.paypalClientId?.trim()
  const secret = s.paypalSecret?.trim()
  if (!id || !secret) throw new Error('PayPal is not set up.')
  const res = await fetch(`${paypalBase(s)}/v1/oauth2/token`, {
    method: 'POST',
    headers: {
      Authorization: `Basic ${Buffer.from(`${id}:${secret}`).toString('base64')}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: 'grant_type=client_credentials',
    signal: AbortSignal.timeout(20_000),
  })
  const json = (await res.json().catch(() => ({}))) as Json
  if (!res.ok || !json.access_token) throw new Error('PayPal sign-in failed. Check the client ID and secret.')
  return String(json.access_token)
}

async function paypal(s: StoreSettingsData, method: 'GET' | 'POST', path: string, body?: unknown, requestId?: string): Promise<Json> {
  const token = await paypalToken(s)
  const res = await fetch(`${paypalBase(s)}${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      ...(requestId ? { 'PayPal-Request-Id': requestId } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(20_000),
  })
  const json = (await res.json().catch(() => ({}))) as Json
  if (!res.ok) throw new Error(String(json.message || `PayPal error ${res.status}`))
  return json
}

const decimal = (amount: number, decimals: number) => (amount / 10 ** decimals).toFixed(decimals)

export async function paypalCreateOrder(
  s: StoreSettingsData,
  args: { orderId: string | number; orderNumber: string; amount: number; currency: string; decimals: number; returnUrl: string; cancelUrl: string },
) {
  const json = await paypal(
    s,
    'POST',
    '/v2/checkout/orders',
    {
      intent: 'CAPTURE',
      purchase_units: [
        {
          reference_id: String(args.orderId),
          custom_id: String(args.orderId),
          description: `Order ${args.orderNumber}`,
          amount: { currency_code: args.currency, value: decimal(args.amount, args.decimals) },
        },
      ],
      payment_source: {
        paypal: { experience_context: { return_url: args.returnUrl, cancel_url: args.cancelUrl, user_action: 'PAY_NOW', shipping_preference: 'NO_SHIPPING' } },
      },
    },
    `order-${args.orderId}-${args.amount}`,
  )
  const links = (json.links as { rel: string; href: string }[]) || []
  const approve = links.find((l) => l.rel === 'payer-action' || l.rel === 'approve')
  return { id: String(json.id), url: approve?.href || '' }
}

/** Captures an approved PayPal order. Returns the capture ID and amount (in cents). */
export async function paypalCapture(s: StoreSettingsData, paypalOrderId: string, decimals: number) {
  const json = await paypal(s, 'POST', `/v2/checkout/orders/${encodeURIComponent(paypalOrderId)}/capture`, {}, `capture-${paypalOrderId}`)
  const unit = ((json.purchase_units as Json[]) || [])[0] as Json | undefined
  const capture = (((unit?.payments as Json | undefined)?.captures as Json[]) || [])[0] as Json | undefined
  const amount = capture?.amount as { value?: string; currency_code?: string } | undefined
  return {
    completed: json.status === 'COMPLETED' && capture?.status === 'COMPLETED',
    captureId: String(capture?.id || ''),
    amount: Math.round(Number(amount?.value || 0) * 10 ** decimals),
    currency: String(amount?.currency_code || ''),
    orderId: String(unit?.custom_id || unit?.reference_id || ''),
  }
}

export async function paypalRefund(s: StoreSettingsData, captureId: string, amount: number, currency: string, decimals: number, key: string) {
  const json = await paypal(
    s,
    'POST',
    `/v2/payments/captures/${encodeURIComponent(captureId)}/refund`,
    { amount: { value: decimal(amount, decimals), currency_code: currency } },
    key,
  )
  return String(json.id)
}
