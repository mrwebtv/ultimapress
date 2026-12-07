'use client'

import Link from 'next/link'
import React, { useEffect, useRef, useState } from 'react'

import { Turnstile } from '@/components/Turnstile'

import { Codes, CurrencyPicker, LineItem, Totals } from './Cart'
import { formatMoney, storeApi, useCart } from './client'

export type Address = {
  firstName?: string
  lastName?: string
  company?: string
  addressLine1?: string
  addressLine2?: string
  city?: string
  state?: string
  postalCode?: string
  country?: string
  phone?: string
}

type Props = {
  countries: { label: string; value: string }[]
  defaultCountry: string
  termsUrl: string | null
  savedAddresses: (Address & { id: number | string; title?: string })[]
  cancelled: boolean
}

const EMPTY: Address = { firstName: '', lastName: '', company: '', addressLine1: '', addressLine2: '', city: '', state: '', postalCode: '', country: '', phone: '' }

function AddressFields({ value, onChange, countries, prefix }: { value: Address; onChange: (a: Address) => void; countries: Props['countries']; prefix: string }) {
  const field = 'w-full rounded-[var(--radius)] border border-border bg-background px-3 py-2'
  const input = (name: keyof Address, label: string, opts: { required?: boolean; auto?: string; half?: boolean } = {}) => (
    <label className={`text-sm ${opts.half ? '' : 'sm:col-span-2'}`}>
      {label}
      {opts.required && <span aria-hidden> *</span>}
      <input className={field} required={opts.required} autoComplete={`${prefix} ${opts.auto || ''}`.trim()} value={value[name] || ''} onChange={(e) => onChange({ ...value, [name]: e.target.value })} maxLength={160} />
    </label>
  )
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {input('firstName', 'First name', { required: true, auto: 'given-name', half: true })}
      {input('lastName', 'Last name', { required: true, auto: 'family-name', half: true })}
      {input('company', 'Company (optional)', { auto: 'organization' })}
      <label className="text-sm sm:col-span-2">
        Country<span aria-hidden> *</span>
        <select className={field} required autoComplete={`${prefix} country`} value={value.country || ''} onChange={(e) => onChange({ ...value, country: e.target.value })}>
          <option value="">Choose your country</option>
          {countries.map((c) => (
            <option key={c.value} value={c.value}>
              {c.label}
            </option>
          ))}
        </select>
      </label>
      {input('addressLine1', 'Street address', { required: true, auto: 'address-line1' })}
      {input('addressLine2', 'Apartment, suite… (optional)', { auto: 'address-line2' })}
      {input('city', 'Town / city', { required: true, auto: 'address-level2', half: true })}
      {input('state', 'County / state', { auto: 'address-level1', half: true })}
      {input('postalCode', 'Postcode', { auto: 'postal-code', half: true })}
      {input('phone', 'Phone', { auto: 'tel', half: true })}
    </div>
  )
}

/** The checkout: details, delivery, payment, then the order is placed and paid. */
export function CheckoutPage({ countries, defaultCountry, termsUrl, savedAddresses, cancelled }: Props) {
  const state = useCart()
  const [email, setEmail] = useState('')
  const [billing, setBilling] = useState<Address>({ ...EMPTY, country: defaultCountry })
  const [shipDifferent, setShipDifferent] = useState(false)
  const [shipping, setShipping] = useState<Address>({ ...EMPTY, country: defaultCountry })
  const [createAccount, setCreateAccount] = useState(false)
  const [password, setPassword] = useState('')
  const [note, setNote] = useState('')
  const [terms, setTerms] = useState(false)
  const [saveAddress, setSaveAddress] = useState(true)
  const [token, setToken] = useState('')
  const [tokenKey, setTokenKey] = useState(0)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(cancelled ? 'The payment was cancelled. You can try again or choose another way to pay.' : '')
  const honeypot = useRef<HTMLInputElement>(null)

  const q = state?.quote
  const settings = state?.settings
  const customer = state?.customer
  const checkout = (state?.cart?.checkout || {}) as { shippingRateId?: string; paymentMethod?: string; pointsToUse?: number }

  // Use the first saved address when logged in.
  useEffect(() => {
    if (savedAddresses[0]) setBilling({ ...EMPTY, ...savedAddresses[0] })
  }, [savedAddresses])

  // Delivery options and tax follow the address (only the country, region and postcode are sent).
  const deliverTo = shipDifferent ? shipping : billing
  const where = `${deliverTo.country}|${deliverTo.state}|${deliverTo.postalCode}|${billing.country}|${billing.state}|${billing.postalCode}`
  useEffect(() => {
    if (!state || !deliverTo.country) return
    const t = setTimeout(() => {
      void storeApi('cart/update', {
        shippingAddress: { country: deliverTo.country, region: deliverTo.state, postcode: deliverTo.postalCode },
        billingAddress: { country: billing.country, region: billing.state, postcode: billing.postalCode },
      })
    }, 500)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [where, Boolean(state)])

  if (!state) return <p className="text-muted-foreground">Loading…</p>
  if (!q?.lines?.length)
    return (
      <p className="text-muted-foreground">
        Your basket is empty. <Link href="/shop" className="up-link underline">Go to the shop</Link>
      </p>
    )

  // Subscriptions need a way to pay that renews (or one the customer pays each time), and an account.
  const subscribing = q.lines.some((l: { plan?: string | null }) => Boolean(l.plan))
  const renewable = [...(settings?.recurringPayments || []), ...(settings?.manualRenewalPayments || [])]
  const payments = (Object.entries(settings?.payments || {}) as [string, string][]).filter(([key, title]) => Boolean(title) && (!subscribing || renewable.includes(key)))
  const method = checkout.paymentMethod && payments.some(([k]) => k === checkout.paymentMethod) ? checkout.paymentMethod : payments[0]?.[0]
  const free = q.totals.total <= 0 && !subscribing
  const mustLogin = !customer && settings && (!settings.guestCheckout || subscribing)
  const under = q.minimumOrder > 0 && q.totals.subtotal < q.minimumOrder

  const place = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    if (termsUrl && !terms) return setError('Please accept the terms and conditions.')
    setBusy(true)
    const r = await fetch('/api/store/checkout', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: customer?.email || email,
        billingAddress: billing,
        shipToDifferent: shipDifferent,
        shippingAddress: shipDifferent ? shipping : undefined,
        shippingRateId: checkout.shippingRateId || q.shipping?.id,
        paymentMethod: free ? 'free' : method,
        customerNote: note,
        acceptTerms: terms,
        createAccount: !customer && (createAccount || Boolean(mustLogin)),
        password: !customer && (createAccount || mustLogin) ? password : undefined,
        saveAddress: Boolean(customer) && saveAddress,
        website: honeypot.current?.value || '',
        turnstileToken: token,
      }),
    })
    const b = await r.json().catch(() => ({}))
    if (!r.ok || !b.redirect) {
      setBusy(false)
      setTokenKey((k) => k + 1)
      return setError(b.error || 'Your order could not be placed. Please try again.')
    }
    window.location.href = b.redirect
  }

  const section = 'rounded-[var(--radius)] border border-border bg-card p-6'
  const field = 'w-full rounded-[var(--radius)] border border-border bg-background px-3 py-2'
  return (
    <form onSubmit={place} className="grid gap-10 lg:grid-cols-[1fr_400px]">
      <div className="flex flex-col gap-6">
        <section className={section}>
          <h2 className="up-heading mb-4 text-xl font-semibold">Your details</h2>
          {customer ? (
            <p className="text-sm">
              Logged in as <strong>{customer.email}</strong>.
            </p>
          ) : (
            <>
              <p className="mb-3 text-sm text-muted-foreground">
                Have an account? <Link href="/account?next=/checkout" className="up-link underline">Log in</Link>
              </p>
              {mustLogin && (
                <p className="mb-3 text-sm">{subscribing ? 'Please log in or create an account to subscribe.' : 'Please log in or create an account to order.'}</p>
              )}
              {(!mustLogin || settings?.allowRegistration) && (
                <label className="text-sm">
                  Email<span aria-hidden> *</span>
                  <input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} onBlur={() => email && storeApi('cart/update', { email })} className={field} maxLength={254} />
                </label>
              )}
              {settings?.allowRegistration && (
                <div className="mt-3">
                  <label className="flex items-center gap-2 text-sm">
                    <input type="checkbox" checked={createAccount || Boolean(mustLogin)} disabled={Boolean(mustLogin)} onChange={(e) => setCreateAccount(e.target.checked)} /> {subscribing ? 'Create an account (you manage your subscription there)' : 'Create an account (track orders, faster checkout)'}
                  </label>
                  {(createAccount || mustLogin) && (
                    <label className="mt-2 block text-sm">
                      Choose a password (at least 8 characters)
                      <input type="password" autoComplete="new-password" minLength={8} required value={password} onChange={(e) => setPassword(e.target.value)} className={field} />
                    </label>
                  )}
                </div>
              )}
            </>
          )}
        </section>

        <section className={section}>
          <h2 className="up-heading mb-4 text-xl font-semibold">Billing address</h2>
          {savedAddresses.length > 1 && (
            <label className="mb-4 block text-sm">
              Saved addresses
              <select className={field} onChange={(e) => { const a = savedAddresses.find((x) => String(x.id) === e.target.value); if (a) setBilling({ ...EMPTY, ...a }) }}>
                {savedAddresses.map((a) => (
                  <option key={String(a.id)} value={String(a.id)}>
                    {a.title || [a.addressLine1, a.city].filter(Boolean).join(', ')}
                  </option>
                ))}
              </select>
            </label>
          )}
          <AddressFields value={billing} onChange={setBilling} countries={countries} prefix="billing" />
          {customer && (
            <label className="mt-3 flex items-center gap-2 text-sm">
              <input type="checkbox" checked={saveAddress} onChange={(e) => setSaveAddress(e.target.checked)} /> Save this address to my account
            </label>
          )}
          {q.shippingRequired && (
            <label className="mt-4 flex items-center gap-2 text-sm">
              <input type="checkbox" checked={shipDifferent} onChange={(e) => setShipDifferent(e.target.checked)} /> Deliver to a different address
            </label>
          )}
        </section>

        {q.shippingRequired && shipDifferent && (
          <section className={section}>
            <h2 className="up-heading mb-4 text-xl font-semibold">Delivery address</h2>
            <AddressFields value={shipping} onChange={setShipping} countries={countries} prefix="shipping" />
          </section>
        )}

        {q.shippingRequired && (
          <section className={section}>
            <h2 className="up-heading mb-4 text-xl font-semibold">Delivery</h2>
            {!deliverTo.country ? (
              <p className="text-sm text-muted-foreground">Choose your country to see the delivery options.</p>
            ) : q.shippingRates.length ? (
              <div className="flex flex-col gap-2">
                {q.shippingRates.map((r: { id: string; title: string; cost: number; displayCost?: number; pickupAddress?: string }) => (
                  <label key={r.id} className="flex cursor-pointer items-start justify-between gap-4 rounded-[var(--radius)] border border-border p-3 has-[:checked]:border-[color:var(--up-primary)]">
                    <span className="flex items-start gap-3">
                      <input type="radio" name="shipping" checked={q.shipping?.id === r.id} onChange={() => storeApi('cart/update', { shippingRateId: r.id })} className="mt-1" />
                      <span>
                        {r.title}
                        {r.pickupAddress && <span className="block whitespace-pre-line text-sm text-muted-foreground">{r.pickupAddress}</span>}
                      </span>
                    </span>
                    {/* The same amount as the delivery line in the totals (tax shown the way prices are). */}
                    <span>{(r.displayCost ?? r.cost) ? formatMoney(r.displayCost ?? r.cost, q.currency.code) : 'Free'}</span>
                  </label>
                ))}
              </div>
            ) : (
              <p className="text-sm" style={{ color: 'var(--destructive, #b91c1c)' }}>
                Sorry, we do not deliver to this address yet.
              </p>
            )}
          </section>
        )}

        <section className={section}>
          <h2 className="up-heading mb-4 text-xl font-semibold">Payment</h2>
          {free ? (
            <p className="text-sm">Nothing to pay.</p>
          ) : payments.length ? (
            <>
            {subscribing && q.totals.total <= 0 && <p className="mb-3 text-sm">Nothing to pay today. Choose how you will pay when your subscription renews.</p>}
            <div className="flex flex-col gap-2">
              {payments.map(([key, title]) => (
                <label key={key} className="flex cursor-pointer items-center gap-3 rounded-[var(--radius)] border border-border p-3 has-[:checked]:border-[color:var(--up-primary)]">
                  <input type="radio" name="payment" checked={method === key} onChange={() => storeApi('cart/update', { paymentMethod: key })} />
                  {title}
                </label>
              ))}
            </div>
            </>
          ) : (
            <p className="text-sm">{subscribing ? 'Subscriptions cannot be paid online here yet. Please contact us.' : 'Payments are not set up yet. Please contact us to order.'}</p>
          )}
          {settings?.rewardsEnabled && customer && Number(customer.rewardPoints) > 0 && (
            <label className="mt-4 block text-sm">
              Use reward points (you have {customer.rewardPoints})
              <input type="number" min={0} max={Number(customer.rewardPoints)} defaultValue={checkout.pointsToUse || 0} onBlur={(e) => storeApi('cart/update', { pointsToUse: Number(e.target.value) || 0 })} className={`${field} max-w-[160px]`} />
            </label>
          )}
        </section>

        {settings?.orderNotes && (
          <section className={section}>
            <label className="text-sm">
              Order notes (optional)
              <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={3} maxLength={2000} placeholder="Anything we should know, e.g. delivery instructions" className={field} />
            </label>
          </section>
        )}
      </div>

      <aside className="flex h-fit flex-col gap-5 rounded-[var(--radius)] border border-border bg-card p-6 lg:sticky lg:top-6">
        <div className="flex items-center justify-between">
          <h2 className="up-heading text-xl font-semibold">Your order</h2>
          <CurrencyPicker state={state} />
        </div>
        <ul className="divide-y divide-border">
          {q.lines.map((l: { id: string }) => (
            <LineItem key={l.id} line={l} currency={q.currency.code} editable={false} />
          ))}
        </ul>
        <Codes state={state} />
        <Totals state={state} />
        {q.errors.map((e: string) => (
          <p key={e} className="text-sm" style={{ color: 'var(--destructive, #b91c1c)' }}>
            {e}
          </p>
        ))}
        {termsUrl && (
          <label className="flex items-start gap-2 text-sm">
            <input type="checkbox" checked={terms} onChange={(e) => setTerms(e.target.checked)} required className="mt-1" />
            <span>
              I have read and accept the{' '}
              <a href={termsUrl} target="_blank" rel="noreferrer" className="up-link underline">
                terms and conditions
              </a>
            </span>
          </label>
        )}
        <input ref={honeypot} name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden />
        <Turnstile onToken={setToken} resetKey={tokenKey} />
        {error && (
          <p role="alert" className="text-sm" style={{ color: 'var(--destructive, #b91c1c)' }}>
            {error}
          </p>
        )}
        <button type="submit" className="up-btn" disabled={busy || under || Boolean(mustLogin && !createAccount && !customer && !settings?.allowRegistration)}>
          {busy ? 'Placing your order…' : free ? 'Place order' : method === 'stripe' || method === 'paypal' ? `Pay ${formatMoney(q.totals.total, q.currency.code)}` : 'Place order'}
        </button>
        {under && <p className="text-sm">The minimum order is {formatMoney(q.minimumOrder, q.currency.code)}.</p>}
      </aside>
    </form>
  )
}
