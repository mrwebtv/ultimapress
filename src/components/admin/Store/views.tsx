import { DefaultTemplate } from '@payloadcms/next/templates'
import { Gutter } from '@payloadcms/ui'
import { notFound, redirect } from 'next/navigation'
import type { AdminViewServerProps } from 'payload'
import React from 'react'

import { hasRole } from '@/access/roles'
import { isStoreEnabled } from '@/store/enabled'

import { ImportExport } from './ImportExport.client'
import { Reports } from './Reports.client'

async function Shell({ props, title, intro, children }: { props: AdminViewServerProps; title: string; intro: string; children: React.ReactNode }) {
  const { initPageResult, params, searchParams } = props
  const { req, permissions, visibleEntities, locale } = initPageResult
  const admin = req.payload.config.routes.admin || '/admin'
  if (!req.user) redirect(`${admin}/login`)
  // Nothing about the shop while the Store switch is off.
  if (!(await isStoreEnabled(req.payload))) notFound()
  const allowed = (req.user as { collection?: string }).collection === 'users' && hasRole(req.user, 'admin', 'editor')
  return (
    <DefaultTemplate
      i18n={req.i18n}
      locale={locale}
      params={params}
      payload={req.payload}
      permissions={permissions}
      searchParams={searchParams}
      user={req.user}
      visibleEntities={visibleEntities}
    >
      <Gutter>
        <div style={{ maxWidth: 1200, padding: '32px 0 64px' }}>
          <h1 style={{ margin: '0 0 8px' }}>{title}</h1>
          <p style={{ color: 'var(--theme-elevation-600)', margin: '0 0 28px', lineHeight: 1.6, maxWidth: 760 }}>{intro}</p>
          {allowed ? children : <p>This page is for administrators and editors.</p>}
        </div>
      </Gutter>
    </DefaultTemplate>
  )
}

/** /admin/store-reports */
export async function StoreReportsView(props: AdminViewServerProps) {
  return (
    <Shell props={props} title="Store reports" intro="Sales, best sellers, customers, coupons, taxes and stock value for any dates. Amounts in other currencies are converted to your store currency with the rate saved on each order. Download any report as a spreadsheet (CSV).">
      <Reports />
    </Shell>
  )
}

/** /admin/store-import-export */
export async function StoreImportExportView(props: AdminViewServerProps) {
  const isAdmin = hasRole(props.initPageResult.req.user, 'admin')
  return (
    <Shell props={props} title="Import and export" intro="Download products, variations, orders and customers as spreadsheets (CSV, opens in Excel, Numbers and Google Sheets), change them and upload them again. Rows are matched by ID, then SKU (or slug, or email for customers); new rows are added. Only the columns in your file are changed.">
      <ImportExport isAdmin={isAdmin} />
    </Shell>
  )
}
