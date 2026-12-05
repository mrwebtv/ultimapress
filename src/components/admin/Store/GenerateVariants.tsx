'use client'

import { useDocumentInfo, useForm, useFormFields } from '@payloadcms/ui'
import React, { useState } from 'react'

/** Product > Variations: makes every combination of the chosen attributes in one click. */
export function GenerateVariants() {
  const { id } = useDocumentInfo()
  const { submit } = useForm()
  const types = useFormFields(([fields]) => fields.variantTypes?.value) as unknown[] | undefined
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<{ text: string; bad?: boolean } | null>(null)

  const run = async () => {
    if (!id) return setMessage({ text: 'Save the product first.', bad: true })
    setBusy(true)
    setMessage({ text: 'Saving and making the variations…' })
    try {
      // Save first, so the attributes just picked are used.
      await submit({ skipValidation: true })
    } catch {
      /* the button below still works with what is saved */
    }
    const r = await fetch(`/api/store/admin/products/${id}/generate-variants`, { method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: '{}' })
    const b = await r.json().catch(() => ({}))
    setBusy(false)
    if (!r.ok) return setMessage({ text: b.error || 'Could not make the variations.', bad: true })
    setMessage({ text: b.created ? `${b.created} new variations made (${b.total} in all). Reloading…` : `Nothing new to make: all ${b.total} variations exist.` })
    if (b.created) setTimeout(() => window.location.reload(), 900)
  }

  const count = Array.isArray(types) ? types.length : 0
  return (
    <div style={{ margin: '8px 0 24px', padding: 16, border: '1px solid var(--theme-elevation-150)', borderRadius: 8 }}>
      <strong>Make the variations</strong>
      <p style={{ margin: '6px 0 12px', color: 'var(--theme-elevation-600)', lineHeight: 1.5 }}>
        Pick the attributes above (Size, Colour…), then make every combination in one click. Each variation can then get its own
        SKU, price, sale price, stock, weight and photos below, or be removed. Variations left without a price use the product price.
      </p>
      <button type="button" className="btn btn--style-primary btn--size-small" disabled={busy || !count} onClick={run} style={{ margin: 0 }}>
        {busy ? 'Working…' : 'Generate all variations'}
      </button>
      {message && <p style={{ margin: '10px 0 0', color: message.bad ? 'var(--theme-error-500)' : 'var(--theme-success-500)' }}>{message.text}</p>}
    </div>
  )
}

export default GenerateVariants
