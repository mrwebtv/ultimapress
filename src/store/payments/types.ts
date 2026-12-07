/**
 * Payment connectors: how the shop talks to a payment provider.
 *
 * Every way to pay (Stripe, PayPal, bank transfer, cash on delivery, and any connector a site
 * adds in src/features/) is one PaymentConnector. The shop never calls a provider directly: it
 * asks the connector to start a payment, check a return or webhook, refund, or charge a saved
 * payment method for a subscription renewal.
 *
 * This interface is kept stable. Later versions only add optional parts, so a connector written
 * today keeps working after every update.
 *
 * Money is always in integer minor units (cents) of the order's currency.
 */
import type { Payload, PayloadRequest } from 'payload'

import type { StoreSettingsData } from '../settings'

export type PaymentContext = {
  payload: Payload
  /** Store settings (Store > Settings), with the built-in providers' keys. Server only. */
  settings: StoreSettingsData
  req?: PayloadRequest
}

/** The order (or subscription renewal) being paid. */
export type PaymentOrder = {
  id: string
  /** Shown to the customer and on the provider's records, e.g. "1042". */
  number: string
  /** Amount to take, in minor units. 0 only when a payment method is being saved (free trial). */
  amount: number
  /** ISO code, e.g. "EUR". */
  currency: string
  /** Digits after the decimal point for this currency (2 for EUR, 0 for JPY). */
  decimals: number
  email: string
  customerName?: string
}

/** A payment method kept by the provider so renewals can be charged without the customer. */
export type SavedPaymentMethod = {
  /** The provider's customer ID, when it has one (Stripe cus_…). */
  customerRef?: string
  /** The provider's payment method, mandate or token ID. */
  methodRef: string
  /** What the customer sees in their account, e.g. "Visa ending 4242". */
  label?: string
}

/** A payment the provider confirmed. */
export type ConfirmedPayment = {
  /** The shop order ID the payment belongs to (as sent in start). */
  orderId: string
  /** The provider's payment ID, used for refunds. */
  reference: string
  amount: number
  currency: string
  /** Present when the customer agreed to keep the payment method for renewals. */
  saved?: SavedPaymentMethod
  /** The provider's session ID from start, when known: a payment for an older attempt at the same basket is then ignored. */
  session?: string
}

export type StartOptions = {
  /** Where the provider sends the customer back. Contains the order and a secret key; keep every parameter. */
  returnUrl: string
  /** Where to go if the customer gives up. */
  cancelUrl: string
  /** True when the basket has a subscription: keep the payment method for renewals (see `recurring`). */
  saveForRenewals: boolean
}

export type RenewalCharge =
  | { ok: true; reference: string }
  /** `customerNeeded`: the bank asked the customer to confirm (3-D Secure). The shop emails a link to pay. */
  | { ok: false; error: string; customerNeeded?: boolean }

export type PaymentConnector = {
  /** Short, lower case, stable: saved on every order. Built in: stripe, paypal, bank, cod. */
  id: string
  /** Name in the admin, e.g. "Card (Stripe)". */
  label: string
  /**
   * The name at checkout, or null when this way to pay is off or not set up.
   * Read keys from Store settings (built in) or the feature's own global (site connectors).
   */
  title: (ctx: PaymentContext) => string | null | Promise<string | null>
  /** Currencies it accepts (ISO codes). Leave out for all. */
  currencies?: string[]

  /**
   * Offline ways to pay (bank transfer, cash on delivery): the order is placed straight away,
   * unpaid, with this status. Leave out for providers the customer pays on.
   */
  offline?: { status: 'processing' | 'on_hold' }

  /** Sends the customer to the provider's payment page. Returns its address and the provider's session ID. */
  start?: (ctx: PaymentContext, order: PaymentOrder, options: StartOptions) => Promise<{ redirect: string; session: string }>
  /**
   * The customer came back to returnUrl. Check with the provider (never trust the address alone)
   * and return the payment when it went through, or null.
   */
  confirmReturn?: (ctx: PaymentContext, args: { session: string; params: URLSearchParams; order: PaymentOrder }) => Promise<ConfirmedPayment | null>
  /**
   * The provider's webhook, at /api/store/payments/<id>/webhook. Verify the signature first and
   * return 'invalid' when it fails. Return the payments it confirms (often none).
   */
  webhook?: (ctx: PaymentContext, request: { body: string; headers: Headers }) => Promise<ConfirmedPayment[] | 'invalid'>
  /** Sends money back. Returns the provider's refund ID. `key` is unique per refund: pass it as the idempotency key. */
  refund?: (ctx: PaymentContext, args: { reference: string; amount: number; currency: string; decimals: number; key: string }) => Promise<string>

  /** Subscriptions renewed automatically. Without this, renewals of this way to pay are paid by the customer each time. */
  recurring?: {
    /** Charges a saved payment method without the customer. `key` is unique per attempt. */
    charge: (ctx: PaymentContext, saved: SavedPaymentMethod, order: PaymentOrder, key: string) => Promise<RenewalCharge>
    /** Sends the customer to save a new payment method (Change card). Confirmed through confirmReturn with amount 0. */
    update?: (ctx: PaymentContext, order: PaymentOrder, saved: SavedPaymentMethod | null, options: Omit<StartOptions, 'saveForRenewals'>) => Promise<{ redirect: string; session: string }>
  }
}
