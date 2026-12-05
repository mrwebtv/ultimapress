'use client'

import { useDocumentInfo, useFormFields } from '@payloadcms/ui'
import React, { useMemo, useState } from 'react'

import { useConfirm } from '@/components/ConfirmDialog'

import { rowsFromForm } from './formRows'

type Item = { id?: string; title?: string; quantity?: number; refundedQty?: number; total?: number }

const DECIMALS: Record<string, number> = { JPY: 0, KRW: 0, HUF: 0, ISK: 0, CLP: 0 }

/** Order screen: invoice, packing slip, resend the confirmation and refunds (partial or full). */
export function OrderActions() {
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
  const [gateway, setGateway] = useState(method === 'stripe' || method === 'paypal')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<{ text: string; bad?: boolean } | null>(null)
  const { confirm, dialog } = useConfirm()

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

  const refund = async () => {
    if (!(refundAmount > 0)) return setMessage({ text: 'Choose items or type an amount.', bad: true })
    // Say exactly what will happen before doing it.
    const chosen = items.filter((i) => (qty[String(i.id)] || 0) > 0)
    const provider = method === 'paypal' ? 'PayPal' : 'Stripe'
    const viaProvider = gateway && (method === 'stripe' || method === 'paypal')
    const details: React.ReactNode[] = [
      chosen.length
        ? `Items: ${chosen.map((i) => `${qty[String(i.id)]} × ${i.title || 'item'}`).join(', ')}`
        : 'No items chosen: an amount only',
      chosen.length
        ? restock
          ? 'Stock: these items go back in stock'
          : 'Stock: not changed (the items do not go back in stock)'
        : 'Stock: not changed',
      viaProvider
        ? `Money: sent back to the customer through ${provider}`
        : method === 'stripe' || method === 'paypal'
          ? `Money: not sent through ${provider}. The refund is only recorded; pay the customer back yourself`
          : 'Money: the refund is recorded on the order; pay the customer back yourself (for example by bank transfer)',
    ]
    if (reason.trim()) details.push(`Reason: ${reason.trim()}`)
    const ok = await confirm({
      title: `Refund ${fmt(refundAmount)}?`,
      message: `${fmt(left)} of this order can still be refunded. ${viaProvider ? 'This cannot be undone.' : ''}`.trim(),
      details,
      confirmLabel: 'Confirm refund',
      tone: 'danger',
    })
    if (!ok) return
    setBusy(true)
    const r = await fetch(`/api/store/admin/orders/${id}/refund`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        amount: refundAmount,
        items: Object.entries(qty).filter(([, n]) => n > 0).map(([itemId, quantity]) => ({ itemId, quantity })),
        restock,
        reason,
        viaGateway: gateway,
      }),
    })
    const b = await r.json().catch(() => ({}))
    setBusy(false)
    if (!r.ok) return setMessage({ text: b.error || 'The refund failed.', bad: true })
    setMessage({ text: `Refunded ${fmt(refundAmount)}. Reloading…` })
    setTimeout(() => window.location.reload(), 900)
  }

  const box: React.CSSProperties = { display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginRight: 12 }}>
      {dialog}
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
        {(paymentStatus === 'paid' || paymentStatus === 'partially_refunded') && left > 0 && (
          <button type="button" className="btn btn--style-secondary btn--size-small" style={{ margin: 0 }} onClick={() => setOpen(!open)}>
            Refund…
          </button>
        )}
      </div>
      {open && (
        <div style={{ padding: 16, border: '1px solid var(--theme-elevation-150)', borderRadius: 8, background: 'var(--theme-elevation-0)', minWidth: 320 }}>
          <strong>Refund (up to {fmt(left)})</strong>
          <table style={{ width: '100%', margin: '10px 0', borderCollapse: 'collapse' }}>
            <tbody>
              {items.map((i) => {
                const max = Number(i.quantity || 0) - Number(i.refundedQty || 0)
                return (
                  <tr key={String(i.id)}>
                    <td style={{ padding: '4px 0' }}>{i.title}</td>
                    <td style={{ padding: '4px 0', width: 90 }}>
                      <input
                        type="number"
                        min={0}
                        max={max}
                        value={qty[String(i.id)] || 0}
                        disabled={max <= 0}
                        onChange={(e) => setQty({ ...qty, [String(i.id)]: Math.max(0, Math.min(max, Number(e.target.value) || 0)) })}
                        style={{ width: 70 }}
                      />{' '}
                      / {max}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
          <label style={{ display: 'block', margin: '6px 0' }}>
            Amount ({currency}) <input value={custom} placeholder={(fromItems / 10 ** decimals).toFixed(decimals)} onChange={(e) => setCustom(e.target.value)} style={{ width: 110 }} />
          </label>
          <label style={{ display: 'block', margin: '6px 0' }}>
            Reason <input value={reason} onChange={(e) => setReason(e.target.value)} style={{ width: '100%' }} maxLength={500} />
          </label>
          <label style={{ display: 'block', margin: '6px 0' }}>
            <input type="checkbox" checked={restock} onChange={(e) => setRestock(e.target.checked)} /> Put the items back in stock
          </label>
          {(method === 'stripe' || method === 'paypal') && (
            <label style={{ display: 'block', margin: '6px 0' }}>
              <input type="checkbox" checked={gateway} onChange={(e) => setGateway(e.target.checked)} /> Send the money back through {method === 'paypal' ? 'PayPal' : 'Stripe'}
            </label>
          )}
          <button type="button" className="btn btn--style-primary btn--size-small" disabled={busy || !(refundAmount > 0)} onClick={refund} style={{ margin: '8px 0 0' }}>
            {busy ? 'Working…' : `Refund ${fmt(Math.max(0, refundAmount))}`}
          </button>
        </div>
      )}
      {message && <span style={{ color: message.bad ? 'var(--theme-error-500)' : 'var(--theme-success-500)' }}>{message.text}</span>}
    </div>
  )
}

export default OrderActions
