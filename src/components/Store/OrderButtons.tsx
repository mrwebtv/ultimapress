'use client'

import React, { useState } from 'react'

import { storeApi } from './client'

/** Invoice, "order again" and "return items" on an order. */
export function OrderButtons({ orderId, invoiceUrl, canReorder, canReturn, items }: { orderId: number; invoiceUrl: string | null; canReorder: boolean; canReturn: boolean; items: { id: string; title: string; quantity: number }[] }) {
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<{ text: string; ok?: boolean } | null>(null)
  const [returning, setReturning] = useState(false)
  const [qty, setQty] = useState<Record<string, number>>({})
  const [reason, setReason] = useState('')

  const reorder = async () => {
    setBusy(true)
    const r = await storeApi('account/reorder', { order: orderId })
    setBusy(false)
    if (r.error) return setMessage({ text: r.error })
    window.location.href = '/cart'
  }

  const requestReturn = async () => {
    const chosen = Object.entries(qty).filter(([, n]) => n > 0).map(([itemId, quantity]) => ({ itemId, quantity }))
    if (!chosen.length) return setMessage({ text: 'Choose what you would like to return.' })
    if (!reason.trim()) return setMessage({ text: 'Please tell us why.' })
    setBusy(true)
    const r = await fetch('/api/store/account/return', { method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ order: orderId, items: chosen, reason }) })
    const b = await r.json().catch(() => ({}))
    setBusy(false)
    if (!r.ok) return setMessage({ text: b.error || 'The return could not be requested.' })
    setReturning(false)
    setMessage({ text: 'Thank you. We will email you once your return is approved.', ok: true })
  }

  return (
    <div className="flex flex-col items-end gap-3">
      <div className="flex flex-wrap gap-2">
        {invoiceUrl && (
          <a href={invoiceUrl} target="_blank" rel="noreferrer" className="up-btn up-btn-outline !px-4 !py-2 text-sm">
            Invoice (PDF)
          </a>
        )}
        {canReorder && (
          <button type="button" onClick={reorder} disabled={busy} className="up-btn up-btn-outline !px-4 !py-2 text-sm">
            Order again
          </button>
        )}
        {canReturn && (
          <button type="button" onClick={() => setReturning(!returning)} className="up-btn up-btn-outline !px-4 !py-2 text-sm">
            Return items
          </button>
        )}
      </div>
      {returning && (
        <div className="w-full max-w-md rounded-[var(--radius)] border border-border bg-card p-4 text-sm">
          {items.filter((i) => i.quantity > 0).map((i) => (
            <label key={i.id} className="mb-2 flex items-center justify-between gap-3">
              <span>{i.title}</span>
              <input type="number" min={0} max={i.quantity} value={qty[i.id] || 0} onChange={(e) => setQty({ ...qty, [i.id]: Math.max(0, Math.min(i.quantity, Number(e.target.value) || 0)) })} className="w-16 rounded-[var(--radius)] border border-border bg-background px-2 py-1" />
            </label>
          ))}
          <label className="mt-2 block">
            Reason
            <textarea value={reason} onChange={(e) => setReason(e.target.value)} rows={3} maxLength={1000} className="w-full rounded-[var(--radius)] border border-border bg-background px-3 py-2" />
          </label>
          <button type="button" onClick={requestReturn} disabled={busy} className="up-btn mt-3 !py-2 text-sm">
            Request return
          </button>
        </div>
      )}
      {message && (
        <p role="status" className="text-sm" style={{ color: message.ok ? undefined : 'var(--destructive, #b91c1c)' }}>
          {message.text}
        </p>
      )}
    </div>
  )
}
