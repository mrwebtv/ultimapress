'use client'

import { useDocumentInfo, useFormFields } from '@payloadcms/ui'
import React, { useEffect, useId, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'

import { rowsFromForm } from './formRows'
import './refund.scss'

type Item = { id?: string; title?: string; quantity?: number; refundedQty?: number; total?: number }

const DECIMALS: Record<string, number> = { JPY: 0, KRW: 0, HUF: 0, ISK: 0, CLP: 0 }

/** Order screen: invoice, packing slip, resend the confirmation and refunds (partial or full). */
export function OrderActions({ refundable = { stripe: 'Stripe', paypal: 'PayPal' } }: { refundable?: Record<string, string> }) {
  const { id } = useDocumentInfo()
  // An array field's own value in the form is its number of rows, not the rows: build the
  // rows from the form's fields (items.0.title, items.0.quantity…).
  const fields = useFormFields(([f]) => f)
  const items = useMemo(() => rowsFromForm(fields, 'items') as Item[], [fields])
  const amount = Number(useFormFields(([f]) => f.amount?.value) || 0)
  const refunded = Number(useFormFields(([f]) => f.refundedTotal?.value) || 0)
  const currency = String(useFormFields(([f]) => f.currency?.value) || 'EUR')
  const method = String(useFormFields(([f]) => f.paymentMethod?.value) || '')
  const paymentStatus = String(useFormFields(([f]) => f.paymentStatus?.value) || '')
  const orderNumber = String(useFormFields(([f]) => f.orderNumber?.value) || id || '')
  const decimals = DECIMALS[currency] ?? 2
  const fmt = (minor: number) => {
    try {
      return new Intl.NumberFormat('en', { style: 'currency', currency }).format(minor / 10 ** decimals)
    } catch {
      return (minor / 10 ** decimals).toFixed(decimals)
    }
  }

  const [open, setOpen] = useState(false)
  const [qty, setQty] = useState<Record<string, number>>({})
  const [custom, setCustom] = useState('')
  const [reason, setReason] = useState('')
  const [restock, setRestock] = useState(true)
  const provider = (refundable[method] || 'the payment provider').replace(/^Card \((.+)\)$/, '$1')
  const [gateway, setGateway] = useState(Boolean(refundable[method]))
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<{ text: string; bad?: boolean } | null>(null)

  const left = amount - refunded
  const fromItems = useMemo(
    () =>
      items.reduce((t, i) => {
        const n = qty[String(i.id)] || 0
        return t + (n && i.quantity ? Math.round((Number(i.total || 0) / i.quantity) * n) : 0)
      }, 0),
    [items, qty],
  )
  const parsed = custom.trim() ? Math.round(Number(custom.replace(',', '.')) * 10 ** decimals) : NaN
  const refundAmount = Math.min(left, Number.isFinite(parsed) ? parsed : fromItems)

  if (!id) return null

  const resend = async () => {
    setBusy(true)
    const r = await fetch(`/api/store/admin/orders/${id}/resend`, { method: 'POST', credentials: 'include' })
    const b = await r.json().catch(() => ({}))
    setBusy(false)
    setMessage(r.ok ? { text: 'Confirmation sent again.' } : { text: b.error || 'Could not send it.', bad: true })
  }

  const chosen = items.filter((i) => (qty[String(i.id)] || 0) > 0)
  const viaProvider = gateway && Boolean(refundable[method])

  const close = () => {
    if (busy) return
    setOpen(false)
    setMessage(null)
  }

  const refund = async () => {
    if (!(refundAmount > 0)) return setMessage({ text: 'Choose items or type an amount.', bad: true })
    setBusy(true)
    setMessage(null)
    const r = await fetch(`/api/store/admin/orders/${id}/refund`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        amount: refundAmount,
        items: Object.entries(qty).filter(([, n]) => n > 0).map(([itemId, quantity]) => ({ itemId, quantity })),
        restock: restock && chosen.length > 0,
        reason,
        viaGateway: viaProvider,
      }),
    }).catch(() => null)
    const b = r ? await r.json().catch(() => ({})) : {}
    if (!r?.ok) {
      setBusy(false)
      return setMessage({ text: b.error || 'The refund failed. Nothing was sent back.', bad: true })
    }
    setMessage({ text: `Refunded ${fmt(refundAmount)}. Reloading the order…` })
    setTimeout(() => window.location.reload(), 900)
  }

  const box: React.CSSProperties = { display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginRight: 12 }}>
      <div style={box}>
        <a className="btn btn--style-secondary btn--size-small" style={{ margin: 0 }} href={`/api/store/orders/${id}/invoice`} target="_blank" rel="noreferrer">
          Invoice (PDF)
        </a>
        <a className="btn btn--style-secondary btn--size-small" style={{ margin: 0 }} href={`/api/store/orders/${id}/invoice?type=packing`} target="_blank" rel="noreferrer">
          Packing slip
        </a>
        <button type="button" className="btn btn--style-secondary btn--size-small" style={{ margin: 0 }} disabled={busy} onClick={resend}>
          Resend confirmation
        </button>
        {/* Also after Refunded was chosen by hand: that only changes the status. */}
        {['paid', 'partially_refunded', 'refunded'].includes(paymentStatus) && left > 0 && (
          <button type="button" className="btn btn--style-secondary btn--size-small" style={{ margin: 0 }} onClick={() => setOpen(true)}>
            Refund…
          </button>
        )}
      </div>
      {open && (
        <RefundDialog onClose={close} title={`Refund order ${orderNumber}`}>
          <p className="up-refund__lead">
            {fmt(amount)} paid{refunded > 0 ? `, ${fmt(refunded)} already refunded` : ''}. Up to <strong>{fmt(left)}</strong> can be refunded.
          </p>

          {items.length > 0 && (
            <div className="up-refund__section">
              <div className="up-refund__label">Items (optional)</div>
              <ul className="up-refund__items">
                {items.map((i) => {
                  const key = String(i.id)
                  const max = Number(i.quantity || 0) - Number(i.refundedQty || 0)
                  const n = qty[key] || 0
                  const set = (v: number) => setQty({ ...qty, [key]: Math.max(0, Math.min(max, v)) })
                  return (
                    <li key={key} className="up-refund__item">
                      <span className="up-refund__item-title">{i.title || 'Item'}</span>
                      {max > 0 ? (
                        <span className="up-refund__stepper" aria-label={`Quantity of ${i.title || 'item'} to refund`}>
                          <button type="button" onClick={() => set(n - 1)} disabled={busy || n <= 0} aria-label="One less">
                            −
                          </button>
                          <span>
                            {n} <small>of {max}</small>
                          </span>
                          <button type="button" onClick={() => set(n + 1)} disabled={busy || n >= max} aria-label="One more">
                            +
                          </button>
                        </span>
                      ) : (
                        <span className="up-refund__muted">Refunded</span>
                      )}
                    </li>
                  )
                })}
              </ul>
            </div>
          )}

          <div className="up-refund__row">
            <label className="up-refund__field">
              <span className="up-refund__label">Amount</span>
              <span className="up-refund__money">
                <span>{currency}</span>
                <input
                  inputMode="decimal"
                  value={custom}
                  placeholder={(Math.min(left, fromItems) / 10 ** decimals).toFixed(decimals)}
                  onChange={(e) => setCustom(e.target.value)}
                  disabled={busy}
                />
              </span>
            </label>
            <button type="button" className="up-refund__link" onClick={() => setCustom((left / 10 ** decimals).toFixed(decimals))} disabled={busy}>
              Refund everything left ({fmt(left)})
            </button>
          </div>

          <label className="up-refund__field">
            <span className="up-refund__label">Reason (optional, shown to the customer)</span>
            <input value={reason} onChange={(e) => setReason(e.target.value)} maxLength={500} disabled={busy} placeholder="e.g. Damaged in delivery" />
          </label>

          <div className="up-refund__toggles">
            <label className={`up-refund__toggle${chosen.length ? '' : ' is-off'}`}>
              <input type="checkbox" checked={restock && chosen.length > 0} disabled={busy || !chosen.length} onChange={(e) => setRestock(e.target.checked)} />
              <span className="up-refund__switch" aria-hidden />
              <span>
                Put the items back in stock
                {!chosen.length && <small>Choose items above to put them back.</small>}
              </span>
            </label>
            {refundable[method] && (
              <label className="up-refund__toggle">
                <input type="checkbox" checked={gateway} disabled={busy} onChange={(e) => setGateway(e.target.checked)} />
                <span className="up-refund__switch" aria-hidden />
                <span>
                  Send the money back through {provider}
                  {!gateway && <small>Only recorded: pay the customer back yourself.</small>}
                </span>
              </label>
            )}
          </div>

          {refundAmount > 0 && (
            <div className="up-refund__summary" role="status">
              <strong>{fmt(refundAmount)}</strong>{' '}
              {viaProvider
                ? `goes back to the customer through ${provider}. This cannot be undone.`
                : 'is recorded on the order. Pay the customer back yourself.'}{' '}
              {chosen.length ? (restock ? 'The items go back in stock.' : 'Stock stays as it is.') : ''} The customer gets an email.
            </div>
          )}

          {message && (
            <p className={`up-refund__message${message.bad ? ' is-bad' : ''}`} role="alert">
              {message.text}
            </p>
          )}

          <div className="up-refund__actions">
            <button type="button" className="up-refund__btn" onClick={close} disabled={busy}>
              Cancel
            </button>
            <button type="button" className="up-refund__btn is-primary" onClick={refund} disabled={busy || !(refundAmount > 0)}>
              {busy ? 'Refunding…' : `Refund ${fmt(Math.max(0, refundAmount))}`}
            </button>
          </div>
        </RefundDialog>
      )}
      {!open && message && <span style={{ color: message.bad ? 'var(--theme-error-500)' : 'var(--theme-success-500)' }}>{message.text}</span>}
    </div>
  )
}


/**
 * The refund window: a real dialog, outside the order's form (a form inside Payload's form would
 * submit the order instead). Closes with ×, Cancel, Escape or a click outside.
 */
function RefundDialog({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  const [mounted, setMounted] = useState(false)
  useEffect(() => setMounted(true), [])
  useEffect(() => {
    const d = ref.current
    if (d && !d.open) d.showModal()
    return () => {
      if (d?.open) d.close()
    }
  }, [mounted])
  if (!mounted) return null
  return createPortal(
    <dialog
      ref={ref}
      className="up-refund"
      aria-labelledby={titleId}
      onCancel={(e) => {
        e.preventDefault()
        onClose()
      }}
      onMouseDown={(e) => {
        if (e.target === ref.current) onClose()
      }}
    >
      <div className="up-refund__panel">
        <header className="up-refund__head">
          <h2 id={titleId}>{title}</h2>
          <button type="button" className="up-refund__close" onClick={onClose} aria-label="Close">
            ×
          </button>
        </header>
        {children}
      </div>
    </dialog>,
    document.body,
  )
}

export default OrderActions
