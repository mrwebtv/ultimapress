'use client'

import React, { useState } from 'react'

import { Turnstile } from '@/components/Turnstile'

import { Stars } from './Stars'

type Review = { id: string; rating: number; title: string; body: string; name: string; date: string; verified: boolean; reply: string; photos: string[] }

/** Approved reviews with photos, and the form (new reviews wait for the shop's approval). */
export function Reviews({ productId, rating, count, reviews }: { productId: number; rating: number; count: number; reviews: Review[] }) {
  const [open, setOpen] = useState(false)
  const [stars, setStars] = useState(0)
  const [photos, setPhotos] = useState<{ value: string; name: string }[]>([])
  const [token, setToken] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<{ text: string; ok?: boolean } | null>(null)

  const upload = async (file: File) => {
    if (photos.length >= 4) return
    const form = new FormData()
    form.append('file', file)
    // Payload reads the other form fields only from `_payload` (JSON), next to the file.
    form.append('_payload', JSON.stringify({ kind: 'review' }))
    const r = await fetch('/api/store/upload', { method: 'POST', body: form, credentials: 'include' })
    const b = await r.json().catch(() => ({}))
    if (!r.ok) return setMessage({ text: b.error || 'The photo could not be uploaded.' })
    setPhotos((p) => [...p, { value: b.value, name: b.name }])
  }

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (!stars) return setMessage({ text: 'Please choose a star rating.' })
    const f = new FormData(e.currentTarget)
    setBusy(true)
    const r = await fetch('/api/store/reviews', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        product: productId,
        rating: stars,
        title: f.get('title'),
        body: f.get('body'),
        name: f.get('name'),
        email: f.get('email'),
        website: f.get('website'),
        photos: photos.map((p) => p.value),
        turnstileToken: token,
      }),
    })
    const b = await r.json().catch(() => ({}))
    setBusy(false)
    if (!r.ok) return setMessage({ text: b.error || 'Your review could not be sent.' })
    setMessage({ text: b.message || 'Thank you! Your review will appear once approved.', ok: true })
    setOpen(false)
  }

  const field = 'w-full rounded-[var(--radius)] border border-border bg-background px-3 py-2'
  return (
    <section id="reviews" className="scroll-mt-24">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="up-heading text-2xl font-semibold">Reviews</h2>
          {count > 0 ? <Stars value={rating} count={count} /> : <p className="text-muted-foreground">No reviews yet.</p>}
        </div>
        <button type="button" className="up-btn up-btn-outline !py-2 text-sm" onClick={() => setOpen(!open)}>
          Write a review
        </button>
      </div>
      {message && (
        <p role="status" className="mb-4 text-sm" style={{ color: message.ok ? undefined : 'var(--destructive, #b91c1c)' }}>
          {message.text}
        </p>
      )}
      {open && (
        <form onSubmit={submit} className="mb-10 grid gap-4 rounded-[var(--radius)] border border-border bg-card p-5">
          <fieldset>
            <legend className="mb-1 text-sm font-semibold">Your rating</legend>
            <div className="flex gap-1 text-2xl" role="radiogroup">
              {[1, 2, 3, 4, 5].map((n) => (
                <button key={n} type="button" role="radio" aria-checked={stars === n} aria-label={`${n} star${n > 1 ? 's' : ''}`} onClick={() => setStars(n)} style={{ color: n <= stars ? 'var(--up-accent)' : undefined }} className={n <= stars ? '' : 'text-muted-foreground/40'}>
                  ★
                </button>
              ))}
            </div>
          </fieldset>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="text-sm">
              Name
              <input name="name" required maxLength={80} className={field} />
            </label>
            <label className="text-sm">
              Email (not shown)
              <input name="email" type="email" required maxLength={254} className={field} />
            </label>
          </div>
          <label className="text-sm">
            Title
            <input name="title" maxLength={120} className={field} />
          </label>
          <label className="text-sm">
            Review
            <textarea name="body" required maxLength={5000} rows={5} className={field} />
          </label>
          {/* Leave this empty: it catches spam robots. */}
          <input name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden />
          <div className="text-sm">
            <span className="mb-1 block">Photos (up to 4)</span>
            <input type="file" accept="image/jpeg,image/png,image/webp" disabled={photos.length >= 4} onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])} />
            {photos.length > 0 && <p className="mt-1 text-muted-foreground">{photos.map((p) => p.name).join(', ')}</p>}
          </div>
          <Turnstile onToken={setToken} />
          <button type="submit" disabled={busy} className="up-btn justify-self-start">
            {busy ? 'Sending…' : 'Send review'}
          </button>
        </form>
      )}
      <ul className="flex flex-col gap-6">
        {reviews.map((r) => (
          <li key={r.id} className="border-b border-border pb-6">
            <div className="flex flex-wrap items-center gap-3">
              <Stars value={r.rating} small />
              {r.title && <strong>{r.title}</strong>}
            </div>
            <p className="mt-1 text-sm text-muted-foreground">
              {r.name}
              {r.verified && ' · Verified buyer'}
              {r.date && ` · ${new Date(r.date).toLocaleDateString()}`}
            </p>
            <p className="mt-3 whitespace-pre-line">{r.body}</p>
            {r.photos.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-2">
                {r.photos.map((p) => (
                  <a key={p} href={p} target="_blank" rel="noreferrer">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={p} alt="Photo from the review" loading="lazy" className="h-24 w-24 rounded-[var(--radius)] border border-border object-cover" />
                  </a>
                ))}
              </div>
            )}
            {r.reply && (
              <div className="mt-3 rounded-[var(--radius)] bg-muted p-3 text-sm">
                <strong>Reply from the shop:</strong> {r.reply}
              </div>
            )}
          </li>
        ))}
      </ul>
    </section>
  )
}
