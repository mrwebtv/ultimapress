import React from 'react'

/** Star rating, e.g. ★★★★☆ (12). */
export function Stars({ value, count, small }: { value: number; count?: number; small?: boolean }) {
  const pct = Math.max(0, Math.min(100, (value / 5) * 100))
  return (
    <span className={`inline-flex items-center gap-1.5 ${small ? 'text-sm' : ''}`} aria-label={`Rated ${value.toFixed(1)} out of 5${count ? `, ${count} reviews` : ''}`}>
      <span className="relative inline-block leading-none tracking-wider" aria-hidden>
        <span className="text-muted-foreground/40">★★★★★</span>
        <span className="absolute inset-0 overflow-hidden whitespace-nowrap" style={{ width: `${pct}%`, color: 'var(--up-accent)' }}>
          ★★★★★
        </span>
      </span>
      {count !== undefined && <span className="text-muted-foreground">({count})</span>}
    </span>
  )
}
