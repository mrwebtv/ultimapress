'use client'

import React, { useEffect, useRef, useState } from 'react'

import { LICENCE_TEXT, TERMS_TEXT } from '@/legal/texts'

type Doc = 'terms' | 'licence'

/** TERMS.md as simple HTML: headings, paragraphs, bullet lists, bold. React escapes all text. */
function Markdown({ text }: { text: string }) {
  const out: React.ReactNode[] = []
  let list: string[] = []
  const bold = (line: string, key: string) =>
    line.split(/(\*\*[^*]+\*\*)/).map((part, i) =>
      part.startsWith('**') && part.endsWith('**') ? <strong key={`${key}-${i}`}>{part.slice(2, -2)}</strong> : part,
    )
  const flush = () => {
    if (!list.length) return
    const items = list
    list = []
    out.push(
      <ul key={`ul-${out.length}`} style={{ margin: '0 0 10px', paddingLeft: 18 }}>
        {items.map((item, i) => (
          <li key={i}>{bold(item, `li-${out.length}-${i}`)}</li>
        ))}
      </ul>,
    )
  }
  text.split('\n').forEach((line, i) => {
    if (line.startsWith('- ')) return void list.push(line.slice(2))
    flush()
    if (!line.trim()) return
    if (line.startsWith('# ')) out.push(<h2 key={i} style={{ fontSize: 16, margin: '0 0 6px' }}>{line.slice(2)}</h2>)
    else if (line.startsWith('## ')) out.push(<h3 key={i} style={{ fontSize: 13, margin: '14px 0 6px' }}>{line.slice(3)}</h3>)
    else if (line === '---') out.push(<hr key={i} style={{ margin: '14px 0' }} />)
    else out.push(<p key={i} style={{ margin: '0 0 8px' }}>{bold(line, `p-${i}`)}</p>)
  })
  flush()
  return <>{out}</>
}

/** Links that open the full Terms and Conditions or Licence in a window, from the copy built into the site. */
export function LegalLinks({ before = 'Read the' }: { before?: string }) {
  const [open, setOpen] = useState<Doc | null>(null)
  const closeRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!open) return
    closeRef.current?.focus()
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(null)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  const link = (doc: Doc, label: string) => (
    <button
      type="button"
      onClick={() => setOpen(doc)}
      style={{ background: 'none', border: 0, padding: 0, color: 'inherit', textDecoration: 'underline', cursor: 'pointer', font: 'inherit' }}
    >
      {label}
    </button>
  )

  return (
    <>
      {before} {link('terms', 'Terms and Conditions')} and the {link('licence', 'UltimaPress Licence')}
      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={open === 'terms' ? 'UltimaPress Terms and Conditions' : 'UltimaPress Licence'}
          onClick={(e) => e.target === e.currentTarget && setOpen(null)}
          style={{ position: 'fixed', inset: 0, zIndex: 1000, background: 'rgba(0,0,0,0.6)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}
        >
          <div
            style={{ width: 'min(720px, 100%)', maxHeight: '85vh', display: 'flex', flexDirection: 'column', background: 'var(--theme-elevation-0)', color: 'var(--theme-text)', border: '1px solid var(--theme-elevation-150)', borderRadius: 12, overflow: 'hidden' }}
          >
            <div style={{ display: 'flex', gap: 6, alignItems: 'center', padding: '10px 14px', borderBottom: '1px solid var(--theme-elevation-150)' }}>
              {(['terms', 'licence'] as Doc[]).map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setOpen(d)}
                  className={`btn btn--size-small ${open === d ? 'btn--style-primary' : 'btn--style-secondary'}`}
                  style={{ margin: 0 }}
                >
                  {d === 'terms' ? 'Terms and Conditions' : 'Licence'}
                </button>
              ))}
              <button ref={closeRef} type="button" onClick={() => setOpen(null)} className="btn btn--style-secondary btn--size-small" style={{ margin: '0 0 0 auto' }}>
                Close
              </button>
            </div>
            <div style={{ overflowY: 'auto', padding: '16px 20px', fontSize: 12, lineHeight: 1.55 }}>
              {open === 'terms' ? (
                <Markdown text={TERMS_TEXT} />
              ) : (
                <pre style={{ margin: 0, whiteSpace: 'pre-wrap', fontFamily: 'inherit', fontSize: 12 }}>{LICENCE_TEXT}</pre>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  )
}
