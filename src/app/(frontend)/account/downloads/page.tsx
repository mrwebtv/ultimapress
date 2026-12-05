import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import React from 'react'

import { AccountNav } from '@/components/Store/Account'
import { currentShopCustomer, requireStore } from '@/store/front'

export const dynamic = 'force-dynamic'

type Doc = Record<string, unknown>

export default async function Downloads() {
  const payload = await requireStore()
  const customer = await currentShopCustomer()
  if (!customer) redirect('/account?next=/account/downloads')
  const grants = (await payload.find({ collection: 'download-grants', where: { customer: { equals: customer.id } }, sort: '-createdAt', depth: 0, limit: 200, overrideAccess: true, showHiddenFields: true })).docs as unknown as Doc[]
  return (
    <div className="container flex flex-col gap-8 py-10 md:py-14">
      <h1 className="up-heading text-3xl font-semibold md:text-4xl">My downloads</h1>
      <AccountNav current="/account/downloads" />
      {grants.length ? (
        <ul className="flex flex-col gap-2">
          {grants.map((g) => {
            const left = g.downloadLimit ? Number(g.downloadLimit) - Number(g.downloadCount || 0) : null
            const expired = Boolean(g.expiresAt && new Date(String(g.expiresAt)) < new Date())
            return (
              <li key={String(g.id)} className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius)] border border-border p-4">
                <span>
                  {String(g.name)}
                  {g.expiresAt && !expired ? <span className="block text-sm text-muted-foreground">Until {new Date(String(g.expiresAt)).toLocaleDateString()}</span> : null}
                </span>
                {expired || left === 0 ? (
                  <span className="text-sm text-muted-foreground">{expired ? 'Expired' : 'No downloads left'}</span>
                ) : (
                  <a href={`/api/store/download/${g.token}`} className="up-btn !px-4 !py-1.5 text-sm">
                    Download{left !== null ? ` (${left} left)` : ''}
                  </a>
                )}
              </li>
            )
          })}
        </ul>
      ) : (
        <p className="text-muted-foreground">Files you buy appear here once paid.</p>
      )}
    </div>
  )
}

export const metadata: Metadata = { title: 'My downloads', robots: { index: false, follow: false } }
