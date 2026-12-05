import crypto from 'crypto'

import type { StoreSettingsData } from './settings'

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

async function stripe(s: StoreSettingsData, method: 'GET' | 'POST', path: string, body?: Record<string, unknown>, idempotencyKey?: string): Promise<Json> {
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
export async function stripeCreateSession(
  s: StoreSettingsData,
  args: { orderId: string | number; orderNumber: string; amount: number; currency: string; email: string; successUrl: string; cancelUrl: string },
) {
  const session = await stripe(
    s,
    'POST',
    '/checkout/sessions',
    {
      mode: 'payment',
      customer_email: args.email,
      client_reference_id: String(args.orderId),
      success_url: args.successUrl,
      cancel_url: args.cancelUrl,
      metadata: { orderId: String(args.orderId) },
      payment_intent_data: { metadata: { orderId: String(args.orderId) }, description: `Order ${args.orderNumber}` },
      line_items: {
        0: {
          quantity: 1,
          price_data: { currency: args.currency.toLowerCase(), unit_amount: args.amount, product_data: { name: `Order ${args.orderNumber}` } },
        },
      },
    },
    `checkout-${args.orderId}-${args.amount}`,
  )
  return { id: String(session.id), url: String(session.url) }
}

export async function stripeGetSession(s: StoreSettingsData, id: string) {
  const session = await stripe(s, 'GET', `/checkout/sessions/${encodeURIComponent(id)}`)
  return {
    paid: session.payment_status === 'paid',
    amount: Number(session.amount_total || 0),
    currency: String(session.currency || '').toUpperCase(),
    paymentIntent: String(session.payment_intent || ''),
    orderId: String((session.metadata as Json | undefined)?.orderId || session.client_reference_id || ''),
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
