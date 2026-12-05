'use client'

import React, { useState } from 'react'

const KINDS = [
  { value: 'products', label: 'Products', importable: true },
  { value: 'variants', label: 'Variations', importable: true },
  { value: 'orders', label: 'Orders', importable: true },
  { value: 'customers', label: 'Customers', importable: true },
]

type Result = { created: number; updated: number; skipped: number; errors: string[] }

export function ImportExport({ isAdmin }: { isAdmin: boolean }) {
  const [kind, setKind] = useState('products')
  const [file, setFile] = useState<File | null>(null)
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState<Result | null>(null)
  const [error, setError] = useState('')

  const upload = async () => {
    if (!file) return
    setBusy(true)
    setError('')
    setResult(null)
    const form = new FormData()
    form.append('file', file)
    const r = await fetch(`/api/store/admin/import?type=${kind}`, { method: 'POST', credentials: 'include', body: form })
    const b = await r.json().catch(() => ({}))
    setBusy(false)
    if (!r.ok) return setError(b.error || 'The import failed.')
    setResult(b)
  }

  const card: React.CSSProperties = { padding: 20, border: '1px solid var(--theme-elevation-150)', borderRadius: 8, marginBottom: 20 }
  return (
    <div>
      <div style={card}>
        <h3 style={{ marginTop: 0 }}>Export</h3>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {KINDS.filter((k) => isAdmin || k.value === 'products' || k.value === 'variants').map((k) => (
            <a key={k.value} className="btn btn--style-secondary btn--size-small" style={{ margin: 0 }} href={`/api/store/admin/export?type=${k.value}`}>
              {k.label} (CSV)
            </a>
          ))}
        </div>
      </div>
      {isAdmin ? (
        <div style={card}>
          <h3 style={{ marginTop: 0 }}>Import</h3>
          <p style={{ color: 'var(--theme-elevation-600)', lineHeight: 1.6 }}>
            Start from an export so the columns are right. Variations: one row per variation, with <code>product_slug</code> and{' '}
            <code>options</code> like <code>Size:M|Colour:Red</code> (missing attributes are made). Categories, brands and tags are made
            when they do not exist. Imported orders are kept as history: no stock changes and no emails. Imported customers choose
            their password with “Forgot password”.
          </p>
          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center' }}>
            <select value={kind} onChange={(e) => setKind(e.target.value)}>
              {KINDS.filter((k) => k.importable).map((k) => (
                <option key={k.value} value={k.value}>
                  {k.label}
                </option>
              ))}
            </select>
            <input type="file" accept=".csv,text/csv" onChange={(e) => setFile(e.target.files?.[0] || null)} />
            <button type="button" className="btn btn--style-primary btn--size-small" style={{ margin: 0 }} disabled={!file || busy} onClick={upload}>
              {busy ? 'Importing… (large files take a few minutes)' : 'Import'}
            </button>
          </div>
          {error && <p style={{ color: 'var(--theme-error-500)' }}>{error}</p>}
          {result && (
            <div style={{ marginTop: 16 }}>
              <p>
                <strong>{result.created}</strong> added, <strong>{result.updated}</strong> updated, <strong>{result.skipped}</strong> skipped.
              </p>
              {result.errors.length > 0 && (
                <ul style={{ color: 'var(--theme-error-500)' }}>
                  {result.errors.slice(0, 50).map((e) => (
                    <li key={e}>{e}</li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>
      ) : (
        <p>Importing is for administrators.</p>
      )}
    </div>
  )
}
