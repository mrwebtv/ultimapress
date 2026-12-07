'use client'

import { useRouter } from 'next/navigation'
import React, { useState } from 'react'

import { useConfirm } from '@/components/ConfirmDialog'

export type SubscriptionView = {
  id: number
  status: string
  schedule: string
  plan: string
  plans: { key: string; label: string }[]
  nextPaymentAt: string | null
  trialEndsAt: string | null
  items: { title: string; quantity: number }[]
  paymentLabel: string
  lastError: string
  canChangePayment: boolean
  manual: boolean
  /** Memberships cannot skip a payment. */
  canSkip: boolean
}

const STATUS: Record<string, string> = {
  active: 'Active',
  on_hold: 'Payment failed',
  paused: 'Paused',
  pending_cancel: 'Cancelled, active until the end of the period',
  cancelled: 'Cancelled',
  expired: 'Ended',
  pending: 'Waiting for payment',
}

const day = (d: string | null) => (d ? new Date(d).toLocaleDateString('en-IE', { day: 'numeric', month: 'long', year: 'numeric' }) : '')

/** One subscription in the customer's account, with skip, schedule, quantity, payment and cancel. */
export function SubscriptionCard({ sub }: { sub: SubscriptionView }) {
  const router = useRouter()
  const { confirm, dialog } = useConfirm()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const open = ['active', 'on_hold', 'pending_cancel'].includes(sub.status)
  const active = sub.status === 'active'

  const send = async (data: Record<string, unknown>) => {
    setBusy(true)
    setError('')
    try {
      const r = await fetch(`/api/store/account/subscriptions/${sub.id}`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      })
      const j = (await r.json().catch(() => ({}))) as { error?: string }
      if (!r.ok) setError(j.error || 'Something went wrong. Please try again.')
      else router.refresh()
    } finally {
      setBusy(false)
    }
  }

  const changePayment = async () => {
    setBusy(true)
    setError('')
    const r = await fetch(`/api/store/account/subscriptions/${sub.id}/payment`, { method: 'POST', credentials: 'include' })
    const j = (await r.json().catch(() => ({}))) as { error?: string; redirect?: string }
    if (r.ok && j.redirect) window.location.href = j.redirect
    else {
      setError(j.error || 'The payment page could not be opened.')
      setBusy(false)
    }
  }

  return (
    <article className="flex flex-col gap-3 rounded-[var(--radius)] border border-border bg-card p-5">
      {dialog}
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-lg font-semibold">{sub.items.map((i) => `${i.title}${i.quantity > 1 ? ` × ${i.quantity}` : ''}`).join(', ')}</h2>
        <span className="rounded-full border border-border px-3 py-0.5 text-xs">{STATUS[sub.status] || sub.status}</span>
      </div>
      <p className="text-sm text-muted-foreground">
        {sub.schedule}
        {open && sub.nextPaymentAt ? ` · ${sub.status === 'pending_cancel' ? 'Ends' : 'Next order'} ${day(sub.nextPaymentAt)}` : ''}
        {sub.trialEndsAt && new Date(sub.trialEndsAt).getTime() > Date.now() ? ` · Free trial until ${day(sub.trialEndsAt)}` : ''}
        {sub.paymentLabel ? ` · ${sub.paymentLabel}` : ''}
        {sub.manual ? ' · You pay each order yourself' : ''}
      </p>
      {sub.lastError && (
        <p className="text-sm">
          The last payment did not go through ({sub.lastError}). Please update your payment method.
        </p>
      )}
      {error && (
        <p className="text-sm" role="alert">
          {error}
        </p>
      )}

      {open && (
        <div className="flex flex-wrap items-center gap-2">
          {active && sub.nextPaymentAt && sub.canSkip && (
            <button type="button" className="up-btn" disabled={busy} onClick={() => send({ action: 'skip' })}>
              Skip next order
            </button>
          )}
          {active && sub.plans.length > 1 && (
            <label className="flex items-center gap-2 text-sm">
              How often
              <select
                className="rounded-[var(--radius)] border border-border bg-background px-2 py-1.5"
                value={sub.plan}
                disabled={busy}
                onChange={(e) => send({ action: 'schedule', plan: e.target.value })}
              >
                {sub.plans.map((p) => (
                  <option key={p.key} value={p.key}>
                    {p.label.replace(/^./, (c) => c.toUpperCase())}
                  </option>
                ))}
              </select>
            </label>
          )}
          {active &&
            sub.items.map((item, n) => (
              <label key={n} className="flex items-center gap-2 text-sm">
                {sub.items.length > 1 ? item.title : 'Quantity'}
                <input
                  type="number"
                  min={1}
                  max={999}
                  defaultValue={item.quantity}
                  disabled={busy}
                  className="w-20 rounded-[var(--radius)] border border-border bg-background px-2 py-1.5"
                  onBlur={(e) => {
                    const q = Number(e.target.value)
                    if (q && q !== item.quantity) send({ action: 'quantity', item: n, quantity: q })
                  }}
                />
              </label>
            ))}
          {sub.canChangePayment && (
            <button type="button" className="up-btn" disabled={busy} onClick={changePayment}>
              {sub.status === 'on_hold' ? 'Update payment method' : 'Change payment method'}
            </button>
          )}
          {sub.status === 'pending_cancel' ? (
            <button type="button" className="up-btn" disabled={busy} onClick={() => send({ action: 'resume' })}>
              Keep my subscription
            </button>
          ) : (
            <button
              type="button"
              className="up-link text-sm underline"
              disabled={busy}
              onClick={async () => {
                if (await confirm({ title: 'Cancel this subscription?', message: 'No more orders will be made.', confirmLabel: 'Cancel subscription', cancelLabel: 'Keep it' })) send({ action: 'cancel' })
              }}
            >
              Cancel subscription
            </button>
          )}
        </div>
      )}
    </article>
  )
}
