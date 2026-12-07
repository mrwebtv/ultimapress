import React from 'react'
import { getPayload } from 'payload'
import configPromise from '@payload-config'

import { currentShopCustomer } from '@/store/front'
import { hasMembership } from '@/store/subscriptions/engine'

type Doc = Record<string, unknown>
const idOf = (v: unknown) => (v && typeof v === 'object' ? (v as { id: number | string }).id : (v as number | string))

export const isMembersOnly = (doc: unknown) => (doc as { audience?: string } | null)?.audience === 'members'

/** True when the visitor is a customer with an active membership this page or post asks for. */
export async function canSeeMembersContent(doc: Doc): Promise<boolean> {
  const customer = await currentShopCustomer()
  if (!customer) return false
  const payload = await getPayload({ config: configPromise })
  let plans = ((doc.membershipPlans as unknown[]) || []).map(idOf).filter(Boolean)
  if (!plans.length) {
    // Any active membership.
    const all = await payload.find({ collection: 'membership-plans', depth: 0, limit: 200, overrideAccess: true, select: {} })
    plans = all.docs.map((p) => p.id)
  }
  return hasMembership(payload, customer.id as number, plans)
}

/**
 * The box members-only content shows instead of itself. Reads no cookies (static pages use it);
 * the members-only route passes `loggedIn`.
 */
export async function MembersGate({ doc, path, loggedIn = false }: { doc: Doc; path: string; loggedIn?: boolean }) {
  let join: { url: string; name: string } | null = null
  try {
    const payload = await getPayload({ config: configPromise })
    const ids = ((doc.membershipPlans as unknown[]) || []).map(idOf).filter(Boolean)
    const found = await payload.find({
      collection: 'membership-plans',
      where: ids.length ? { id: { in: ids } } : {},
      depth: 0,
      limit: 20,
      overrideAccess: true,
    })
    const plan = (found.docs as unknown as Doc[]).find((p) => p.joinUrl)
    if (plan) join = { url: String(plan.joinUrl), name: String(plan.name || '') }
  } catch {
    /* the store may be off */
  }
  return (
    <div className="container py-10">
      <div className="mx-auto flex max-w-[40rem] flex-col items-center gap-4 rounded-[var(--radius)] border border-border bg-card p-8 text-center">
        <h2 className="up-heading text-2xl font-semibold">This is for members</h2>
        <p className="text-muted-foreground">
          {loggedIn ? 'Your account does not have a membership that includes this yet.' : 'Log in to read it, or become a member.'}
        </p>
        <div className="flex flex-wrap justify-center gap-3">
          {join && (
            <a className="up-btn" href={join.url}>
              {join.name ? `Join ${join.name}` : 'Become a member'}
            </a>
          )}
          {!loggedIn && (
            <a className="up-link underline" href={`/account?next=${encodeURIComponent(path)}`}>
              Log in
            </a>
          )}
        </div>
      </div>
    </div>
  )
}
