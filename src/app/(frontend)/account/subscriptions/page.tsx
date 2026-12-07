import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import React from 'react'

import { AccountNav } from '@/components/Store/Account'
import { SubscriptionCard, type SubscriptionView } from '@/components/Store/Subscriptions'
import { currentShopCustomer, requireStore } from '@/store/front'
import { paymentConnector } from '@/store/payments'
import { planLabel, parsePlan } from '@/store/subscriptions/plans'

export const dynamic = 'force-dynamic'

type Doc = Record<string, unknown>
const idOf = (v: unknown) => (v && typeof v === 'object' ? (v as { id: number | string }).id : (v as number | string))

export default async function Subscriptions({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const payload = await requireStore()
  const customer = await currentShopCustomer()
  if (!customer) redirect('/account?next=/account/subscriptions')
  const notice = (await searchParams).payment

  const [subs, memberships] = await Promise.all([
    payload.find({ collection: 'subscriptions', where: { customer: { equals: customer.id } }, sort: '-createdAt', depth: 1, limit: 50, overrideAccess: true }),
    payload.find({
      collection: 'memberships',
      where: { and: [{ customer: { equals: customer.id } }, { status: { equals: 'active' } }] },
      depth: 1,
      limit: 50,
      overrideAccess: true,
    }),
  ])

  // The products' schedules (a product's link from a subscription only carries its title and address).
  const ids = [...new Set((subs.docs as unknown as Doc[]).flatMap((s) => ((s.items as Doc[]) || []).map((i) => idOf(i.product))))]
  const products = ids.length
    ? ((await payload.find({ collection: 'products', where: { id: { in: ids } }, depth: 0, limit: ids.length, overrideAccess: true })).docs as unknown as Doc[])
    : []
  const productById = new Map(products.map((p) => [String(p.id), p]))

  const views: SubscriptionView[] = []
  for (const s of subs.docs as unknown as Doc[]) {
    const items = ((s.items as Doc[]) || []).map((i) => {
      const product = productById.get(String(idOf(i.product))) || {}
      const sub = (product.subscription || {}) as Doc
      const plans = ((sub.plans as Doc[]) || []).map((p) => `${p.every}:${p.unit}`)
      const membership = (((sub.membershipPlans as unknown[]) || []).length || 0) > 0
      return { title: String(i.title || product.title || 'Item'), quantity: Number(i.quantity || 1), plans: plans.length ? plans : ['1:month'], membership }
    })
    // Schedules every product in the subscription offers.
    const shared = items.reduce<string[]>((acc, i, n) => (n === 0 ? i.plans : acc.filter((p) => i.plans.includes(p))), [])
    views.push({
      id: s.id as number,
      status: String(s.status),
      schedule: String(s.planLabel || ''),
      plan: `${s.every}:${s.unit}`,
      plans: shared.map((p) => ({ key: p, label: planLabel(parsePlan(p)!) })),
      nextPaymentAt: (s.nextPaymentAt as string) || null,
      // Only while the trial is still running (nothing paid yet).
      trialEndsAt: s.status === 'active' && !Number(s.paymentsMade || 0) ? (s.trialEndsAt as string) || null : null,
      canSkip: !items.some((i) => i.membership),
      items: items.map(({ title, quantity }) => ({ title, quantity })),
      paymentLabel: String(s.paymentLabel || ''),
      lastError: s.status === 'on_hold' ? String(s.lastError || '') : '',
      canChangePayment: Boolean(paymentConnector(s.paymentMethod)?.recurring?.update),
      manual: s.renewal === 'manual',
    })
  }

  return (
    <div className="container flex flex-col gap-8 py-10 md:py-14">
      <h1 className="up-heading text-3xl font-semibold md:text-4xl">My subscriptions</h1>
      <AccountNav current="/account/subscriptions" />
      {notice === 'updated' && <p className="rounded-[var(--radius)] border border-border bg-card p-4">Your payment method is updated.</p>}
      {notice === 'error' && <p className="rounded-[var(--radius)] border border-border bg-card p-4">Your payment method could not be updated. Please try again.</p>}
      {views.length ? (
        <div className="flex flex-col gap-4">
          {views.map((v) => (
            <SubscriptionCard key={v.id} sub={v} />
          ))}
        </div>
      ) : (
        <p className="text-muted-foreground">
          You have no subscriptions. <a className="up-link underline" href="/shop">Visit the shop</a>
        </p>
      )}

      {memberships.docs.length > 0 && (
        <section className="flex flex-col gap-3">
          <h2 className="up-heading text-xl font-semibold">My memberships</h2>
          <ul className="flex flex-col gap-2">
            {(memberships.docs as unknown as Doc[]).map((m) => {
              const plan = (m.plan && typeof m.plan === 'object' ? m.plan : {}) as Doc
              return (
                <li key={String(m.id)} className="rounded-[var(--radius)] border border-border bg-card p-4">
                  <strong>{String(plan.name || 'Membership')}</strong>
                  {m.endsAt ? <span className="text-muted-foreground"> · until {new Date(String(m.endsAt)).toLocaleDateString('en-IE', { day: 'numeric', month: 'long', year: 'numeric' })}</span> : null}
                  {plan.description ? <p className="mt-1 text-sm text-muted-foreground">{String(plan.description)}</p> : null}
                  {m.subscription ? <span className="sr-only">Subscription {String(idOf(m.subscription))}</span> : null}
                </li>
              )
            })}
          </ul>
        </section>
      )}
    </div>
  )
}

export const metadata: Metadata = { title: 'My subscriptions', robots: { index: false, follow: false } }
