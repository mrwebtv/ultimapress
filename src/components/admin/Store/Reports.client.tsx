'use client'

import React, { useCallback, useEffect, useState } from 'react'

type Report = { title: string; headers: string[]; rows: (string | number)[][]; summary: { label: string; value: string | number }[] }

const TYPES = [
  { value: 'sales', label: 'Sales' },
  { value: 'products', label: 'Best sellers' },
  { value: 'customers', label: 'Customers' },
  { value: 'coupons', label: 'Coupons' },
  { value: 'taxes', label: 'Taxes' },
  { value: 'stock', label: 'Stock value' },
]

const iso = (d: Date) => d.toISOString().slice(0, 10)

export function Reports() {
  const [type, setType] = useState('sales')
  const [from, setFrom] = useState(iso(new Date(Date.now() - 30 * 86400_000)))
  const [to, setTo] = useState(iso(new Date()))
  const [report, setReport] = useState<Report | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const qs = `type=${type}&from=${from}&to=${to}`
  const load = useCallback(async () => {
    setBusy(true)
    setError('')
    const r = await fetch(`/api/store/admin/reports?${qs}`, { credentials: 'include' })
    const b = await r.json().catch(() => ({}))
    setBusy(false)
    if (!r.ok) return setError(b.error || 'Could not load the report.')
    setReport(b)
  }, [qs])

  useEffect(() => {
    void load()
  }, [load])

  const preset = (days: number) => {
    setFrom(iso(new Date(Date.now() - days * 86400_000)))
    setTo(iso(new Date()))
  }

  const max = report && type === 'sales' ? Math.max(1, ...report.rows.map((r) => Number(r[2]) || 0)) : 1
  return (
    <div>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 16 }}>
        {TYPES.map((t) => (
          <button key={t.value} type="button" onClick={() => setType(t.value)} className={`btn btn--size-small ${type === t.value ? 'btn--style-primary' : 'btn--style-secondary'}`} style={{ margin: 0 }}>
            {t.label}
          </button>
        ))}
      </div>
      {type !== 'stock' && (
        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center', marginBottom: 20 }}>
          <label>
            From <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
          </label>
          <label>
            To <input type="date" value={to} onChange={(e) => setTo(e.target.value)} />
          </label>
          {[7, 30, 90, 365].map((d) => (
            <button key={d} type="button" className="btn btn--style-secondary btn--size-small" style={{ margin: 0 }} onClick={() => preset(d)}>
              Last {d} days
            </button>
          ))}
        </div>
      )}
      <a className="btn btn--style-secondary btn--size-small" style={{ margin: '0 0 20px' }} href={`/api/store/admin/reports?${qs}&format=csv`}>
        Download CSV
      </a>
      {busy && <p>Loading…</p>}
      {error && <p style={{ color: 'var(--theme-error-500)' }}>{error}</p>}
      {report && !busy && (
        <>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))', gap: 12, margin: '0 0 24px' }}>
            {report.summary.map((s) => (
              <div key={s.label} style={{ padding: 16, border: '1px solid var(--theme-elevation-150)', borderRadius: 8 }}>
                <div style={{ color: 'var(--theme-elevation-600)', fontSize: 13 }}>{s.label}</div>
                <div style={{ fontSize: 24, fontWeight: 600, marginTop: 4 }}>{s.value}</div>
              </div>
            ))}
          </div>
          {type === 'sales' && report.rows.length > 1 && (
            <div style={{ display: 'flex', alignItems: 'flex-end', gap: 2, height: 140, margin: '0 0 24px', borderBottom: '1px solid var(--theme-elevation-150)' }} aria-label="Gross sales by day">
              {report.rows.map((r) => (
                <div key={String(r[0])} title={`${r[0]}: ${r[2]}`} style={{ flex: 1, minWidth: 2, height: `${(Number(r[2]) / max) * 100}%`, background: 'var(--theme-success-500)', borderRadius: '2px 2px 0 0' }} />
              ))}
            </div>
          )}
          {report.rows.length ? (
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 14 }}>
                <thead>
                  <tr>
                    {report.headers.map((h) => (
                      <th key={h} style={{ textAlign: 'left', padding: '8px 10px', borderBottom: '1px solid var(--theme-elevation-200)' }}>
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {report.rows.slice(0, 500).map((r, i) => (
                    <tr key={i}>
                      {r.map((c, j) => (
                        <td key={j} style={{ padding: '6px 10px', borderBottom: '1px solid var(--theme-elevation-100)' }}>
                          {c}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
              {report.rows.length > 500 && <p>Showing the first 500 rows. Download the CSV for all {report.rows.length}.</p>}
            </div>
          ) : (
            <p>Nothing in these dates yet.</p>
          )}
        </>
      )}
    </div>
  )
}
