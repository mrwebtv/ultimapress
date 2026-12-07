'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import React, { useState } from 'react'

import { Turnstile } from '@/components/Turnstile'

const field = 'w-full rounded-[var(--radius)] border border-border bg-background px-3 py-2'

async function post(url: string, data: unknown) {
  const r = await fetch(url, { method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) })
  const b = await r.json().catch(() => ({}))
  return { ok: r.ok, status: r.status, data: b, error: b.error || b.errors?.[0]?.message || (r.ok ? '' : 'Something went wrong. Please try again.') }
}

/** Log in, create an account, or ask for a password reset link. */
export function AccountForms({ allowRegistration, next }: { allowRegistration: boolean; next: string }) {
  const router = useRouter()
  const [mode, setMode] = useState<'login' | 'register' | 'forgot'>('login')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<{ text: string; ok?: boolean } | null>(null)
  const [token, setToken] = useState('')
  const go = () => {
    // Only addresses on this site (no //other-site or /\other-site).
    router.replace(/^\/(?![/\\])[\w\-/?=&.]*$/.test(next) ? next : '/account')
    router.refresh()
  }

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const f = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>
    setBusy(true)
    setMessage(null)
    if (mode === 'login') {
      // The store's own login: the customer gets their own cookie, so an admin login stays.
      const r = await post('/api/store/account/login', { email: f.email, password: f.password })
      setBusy(false)
      if (!r.ok) return setMessage({ text: r.status === 429 ? 'Too many tries. Please wait a few minutes.' : r.error || 'The email or password is not right.' })
      return go()
    }
    if (mode === 'register') {
      const r = await post('/api/store/account/register', { ...f, acceptsMarketing: f.acceptsMarketing === 'on', turnstileToken: token })
      setBusy(false)
      if (!r.ok) return setMessage({ text: r.error })
      return go()
    }
    const r = await post('/api/store/account/forgot', { email: f.email })
    setBusy(false)
    setMessage(r.ok ? { text: 'If there is an account with this email, we have sent a link to choose a new password.', ok: true } : { text: r.error })
  }

  return (
    <div className="mx-auto max-w-md rounded-[var(--radius)] border border-border bg-card p-8">
      <h1 className="up-heading mb-6 text-2xl font-semibold">{mode === 'login' ? 'Log in' : mode === 'register' ? 'Create an account' : 'Reset your password'}</h1>
      <form onSubmit={submit} className="flex flex-col gap-4">
        {mode === 'register' && (
          <label className="text-sm">
            Name
            <input name="name" autoComplete="name" maxLength={120} className={field} />
          </label>
        )}
        <label className="text-sm">
          Email
          <input name="email" type="email" required autoComplete="email" maxLength={254} className={field} />
        </label>
        {mode !== 'forgot' && (
          <label className="text-sm">
            Password
            <input name="password" type="password" required minLength={mode === 'register' ? 8 : 1} autoComplete={mode === 'register' ? 'new-password' : 'current-password'} className={field} />
          </label>
        )}
        {mode === 'register' && (
          <>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" name="acceptsMarketing" /> Email me news and offers
            </label>
            <input name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden />
            <Turnstile onToken={setToken} />
          </>
        )}
        {message && (
          <p role="status" className="text-sm" style={{ color: message.ok ? undefined : 'var(--destructive, #b91c1c)' }}>
            {message.text}
          </p>
        )}
        <button type="submit" disabled={busy} className="up-btn">
          {busy ? 'Please wait…' : mode === 'login' ? 'Log in' : mode === 'register' ? 'Create account' : 'Send the link'}
        </button>
      </form>
      <div className="mt-6 flex flex-col gap-2 text-sm">
        {mode !== 'login' && (
          <button type="button" className="up-link text-left underline" onClick={() => setMode('login')}>
            I have an account: log in
          </button>
        )}
        {mode !== 'register' && allowRegistration && (
          <button type="button" className="up-link text-left underline" onClick={() => setMode('register')}>
            New here? Create an account
          </button>
        )}
        {mode !== 'forgot' && (
          <button type="button" className="up-link text-left underline" onClick={() => setMode('forgot')}>
            Forgot your password?
          </button>
        )}
      </div>
    </div>
  )
}

/** Choose a new password from the emailed link. */
export function ResetForm({ token }: { token: string }) {
  const router = useRouter()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    if (String(f.get('password')).length < 8) return setError('Please choose at least 8 characters.')
    setBusy(true)
    const r = await post('/api/store/account/reset', { token, password: f.get('password') })
    setBusy(false)
    if (!r.ok) return setError(r.error || 'This link has expired or was already used. Please ask for a new one.')
    router.replace('/account')
    router.refresh()
  }
  return (
    <form onSubmit={submit} className="mx-auto flex max-w-md flex-col gap-4 rounded-[var(--radius)] border border-border bg-card p-8">
      <h1 className="up-heading text-2xl font-semibold">Choose a new password</h1>
      <label className="text-sm">
        New password (at least 8 characters)
        <input name="password" type="password" required minLength={8} autoComplete="new-password" className={field} />
      </label>
      {error && <p className="text-sm" style={{ color: 'var(--destructive, #b91c1c)' }}>{error}</p>}
      <button type="submit" disabled={busy} className="up-btn">
        Save password
      </button>
    </form>
  )
}

export function LogoutButton() {
  const router = useRouter()
  return (
    <button
      type="button"
      className="up-btn up-btn-outline !px-4 !py-2 text-sm"
      onClick={async () => {
        // Ends the customer login only; an admin logged in in this browser stays logged in.
        await fetch('/api/store/account/logout', { method: 'POST', credentials: 'include' }).catch(() => null)
        router.replace('/account')
        router.refresh()
      }}
    >
      Log out
    </button>
  )
}

/** Saved addresses: removed here, added at checkout. */
export function AddressList({ addresses }: { addresses: { id: number; text: string }[] }) {
  const router = useRouter()
  if (!addresses.length) return <p className="text-sm text-muted-foreground">Addresses you use at checkout are saved here.</p>
  return (
    <ul className="grid gap-3 sm:grid-cols-2">
      {addresses.map((a) => (
        <li key={a.id} className="flex flex-col justify-between gap-3 rounded-[var(--radius)] border border-border p-4 text-sm">
          <address className="whitespace-pre-line not-italic">{a.text}</address>
          <button
            type="button"
            className="self-start text-muted-foreground underline"
            onClick={async () => {
              await fetch(`/api/store/account/addresses/${a.id}`, { method: 'DELETE', credentials: 'include' })
              router.refresh()
            }}
          >
            Remove
          </button>
        </li>
      ))}
    </ul>
  )
}

export function AccountNav({ current }: { current: string }) {
  const links = [
    ['/account', 'Overview'],
    ['/account/orders', 'Orders'],
    ['/account/subscriptions', 'Subscriptions'],
    ['/account/downloads', 'Downloads'],
    ['/account/addresses', 'Addresses'],
    ['/wishlist', 'Wishlist'],
  ]
  return (
    <nav className="flex flex-wrap gap-2" aria-label="My account">
      {links.map(([href, label]) => (
        <Link key={href} href={href} aria-current={current === href ? 'page' : undefined} className={`rounded-full border px-4 py-1.5 text-sm ${current === href ? 'border-[color:var(--up-primary)] font-semibold' : 'border-border'}`}>
          {label}
        </Link>
      ))}
    </nav>
  )
}
