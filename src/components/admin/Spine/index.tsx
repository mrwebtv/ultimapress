import type { Payload, SanitizedPermissions, TypedUser, VisibleEntities } from 'payload'
import { EntityType, groupNavItems } from '@payloadcms/ui/shared'
import React from 'react'

import { isStoreEnabled } from '@/store/enabled'

import { SidebarClient } from './Sidebar.client'
import { STORE_MENU, STORE_PAGES, inStoreMenu, isStoreEntity, type StorePage } from './storeMenu'
import {
  SPINE_GROUPS,
  SPINE_NODES,
  type SpineNodeKey,
  type SpinePanel,
  type SpineSection,
} from './nodes'

type Props = {
  payload: Payload
  permissions: SanitizedPermissions
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  i18n: any
  user?: TypedUser | null
  visibleEntities?: VisibleEntities
}

const text = (value: unknown, fallback = ''): string => {
  if (typeof value === 'string') return value
  if (value && typeof value === 'object') {
    const v = value as Record<string, string>
    return v.en || Object.values(v)[0] || fallback
  }
  return fallback
}

const safe = async <T,>(fn: () => Promise<T>, fallback: T): Promise<T> => {
  try {
    return await fn()
  } catch {
    return fallback
  }
}

/**
 * The admin menu (server part): works out which section every collection and global
 * belongs to and counts what needs attention, then draws the Sidebar.
 * Replaces Payload's default menu (admin.components.Nav). The folder and the names
 * keep the menu's old name, "the Spine".
 */
export async function Spine(props: Props) {
  const { payload, permissions, i18n, user, visibleEntities } = props
  if (!payload?.config) return null

  const admin = payload.config.routes.admin || '/admin'
  const { collections, globals } = payload.config
  const visibleCollections = visibleEntities?.collections ?? collections.map((c) => c.slug)
  const visibleGlobals = visibleEntities?.globals ?? globals.map((g) => g.slug)

  const groups = groupNavItems(
    [
      ...collections
        .filter((c) => visibleCollections.includes(c.slug))
        .map((entity) => ({ type: EntityType.collection as const, entity })),
      ...globals
        .filter((g) => visibleGlobals.includes(g.slug))
        .map((entity) => ({ type: EntityType.global as const, entity })),
    ],
    permissions,
    i18n,
  )

  const panels = new Map<SpineNodeKey, SpinePanel>()
  for (const n of SPINE_NODES) panels.set(n.key, { ...n, sections: [] })
  panels.set('settings', { key: 'settings', label: 'Settings', hint: 'Site and people', sections: [] })

  const reqUser = user ?? undefined
  const sectionJobs: Promise<void>[] = []
  const storeOn = await safe(() => isStoreEnabled(payload), false)
  // Store collections and globals are placed by storeMenu.ts (by slug), not by their group.
  const storeSections = new Map<string, SpineSection>()

  for (const group of groups) {
    const nodeKey = SPINE_GROUPS[text(group.label).trim().toLowerCase()] ?? 'yours'
    const panel = panels.get(nodeKey)!
    for (const entity of group.entities) {
      const label = text(entity.label, entity.slug)
      const isGlobal = entity.type === EntityType.global
      const storeKey = isGlobal ? `global:${entity.slug}` : entity.slug
      // Anything of the store's: placed by storeMenu.ts while the store is on, never shown while it is off.
      // A store entity not in the menu (or added to the 'Store' group without a place) is left out.
      const forStore = isStoreEntity(storeKey) || nodeKey === 'store'
      if (forStore && (!storeOn || !inStoreMenu(storeKey))) continue
      if (isGlobal) {
        const section = { key: `g-${entity.slug}`, title: label, href: `${admin}/globals/${entity.slug}`, rows: [] }
        if (forStore) storeSections.set(storeKey, section)
        else panel.sections.push(section)
        continue
      }
      const slug = entity.slug
      const section: SpineSection = {
        key: `c-${slug}`,
        title: label,
        href: `${admin}/collections/${slug}`,
        newHref: permissions?.collections?.[slug]?.create ? `${admin}/collections/${slug}/create` : undefined,
        rows: [],
      }
      if (forStore) storeSections.set(storeKey, section)
      else panel.sections.push(section)
      sectionJobs.push(
        (async () => {
          const res = await safe(
            () =>
              payload.count({
                collection: slug as never,
                user: reqUser,
                overrideAccess: false,
              }),
            { totalDocs: undefined as unknown as number },
          )
          section.count = res.totalDocs
        })(),
      )
    }
  }

  // What needs you: comments waiting and form entries from the last 7 days.
  const canRead = (slug: string) => Boolean(permissions?.collections?.[slug]?.read)
  const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString()
  const [pending, entries] = await Promise.all([
    canRead('comments')
      ? safe(
          () => payload.count({ collection: 'comments', where: { status: { equals: 'pending' } }, user: reqUser, overrideAccess: false }),
          { totalDocs: 0 },
        )
      : { totalDocs: 0 },
    canRead('form-submissions')
      ? safe(
          () =>
            payload.count({
              collection: 'form-submissions',
              where: { createdAt: { greater_than: weekAgo } },
              user: reqUser,
              overrideAccess: false,
            }),
          { totalDocs: 0 },
        )
      : { totalDocs: 0 },
    ...sectionJobs,
  ])

  const grow = panels.get('grow')!
  grow.badge = pending.totalDocs + entries.totalDocs || undefined
  for (const s of grow.sections) {
    if (s.key === 'c-comments' && pending.totalDocs) s.meta = `${pending.totalDocs} waiting`
    if (s.key === 'c-form-submissions' && entries.totalDocs) s.meta = `${entries.totalDocs} this week`
  }

  const u0 = (user ?? {}) as { role?: string }
  if (u0.role === 'admin') {
    panels.get('settings')!.sections.unshift({
      key: 'site-care',
      rows: [
        { key: 'health', label: 'Site health', href: `${admin}/site-health`, meta: 'What needs fixing' },
        { key: 'backups', label: 'Backups', href: `${admin}/backups`, meta: 'Daily, restore, download' },
        { key: 'security', label: 'Security', href: `${admin}/security`, meta: 'Code and package check' },
        { key: 'gdpr', label: 'Personal data requests', href: `${admin}/personal-data`, meta: 'GDPR export and delete' },
      ],
    })
    grow.sections.unshift({
      key: 'analytics',
      rows: [{ key: 'analytics', label: 'Analytics', href: `${admin}/analytics`, meta: 'Visitors, pages, sources' }],
    })
  }
  // Built-in shortcuts that are not collections.
  panels.get('dashboard')!.sections.unshift({
    key: 'dash',
    rows: [
      { key: 'overview', label: 'Overview', href: admin },
      { key: 'site', label: 'View website', href: '/', external: true, meta: 'Opens in a new tab' },
    ],
  })
  if (permissions?.globals?.['site-settings']?.update) {
    panels.get('design')!.sections.unshift({
      key: 'site-design',
      rows: [
        { key: 'look', label: 'Template, colours and fonts', href: `${admin}/globals/site-settings`, meta: 'Site Settings' },
        { key: 'kits', label: 'Starter kits', href: `${admin}/starter-kits`, meta: 'Designed pages in one click' },
      ],
    })
  }
  panels.get('build')!.sections.unshift({
    key: 'claude',
    rows: [
      { key: 'bwc', label: 'Build with AI', href: `${admin}#build-with-claude`, meta: 'Connect AI Client' },
      { key: 'feature', label: 'Build a feature', href: `${admin}/build-a-feature`, meta: 'How it works' },
      ...(u0.role === 'admin'
        ? [{ key: 'code', label: 'Site code', href: `${admin}/site-code`, meta: 'Download, change, put live' }]
        : []),
    ],
  })
  // The Store node: only while the Store switch is on (its collections are hidden otherwise).
  const store = panels.get('store')!
  if (!storeOn) {
    panels.delete('store')
  } else {
    const canStaff = u0.role === 'admin' || u0.role === 'editor'
    const sectionFor = (item: string): SpineSection | undefined => {
      if (item in STORE_PAGES) {
        const page = STORE_PAGES[item as StorePage]
        if (page.staff && !canStaff) return undefined
        return { key: `store-${item}`, title: page.label, href: page.external ? page.path : `${admin}${page.path}`, external: page.external, rows: [] }
      }
      return storeSections.get(item)
    }
    // Sections in the order of storeMenu.ts; each heading goes on its first visible item.
    const headed = (heading: string, items: string[]) =>
      items
        .map(sectionFor)
        .filter((s): s is SpineSection => Boolean(s))
        .map((s, i) => ({ ...s, heading: i === 0 ? heading : undefined, grouped: i > 0 }))
    // (Counts were filled in above: every section job has finished by now.)
    store.sections = STORE_MENU.flatMap((g) => headed(g.heading, g.items))
    const toDo = canRead('orders')
      ? await safe(() => payload.count({ collection: 'orders', where: { status: { equals: 'processing' } }, user: reqUser, overrideAccess: false }), { totalDocs: 0 })
      : { totalDocs: 0 }
    store.badge = toDo.totalDocs || undefined
    for (const s of store.sections) if (s.key === 'c-orders' && toDo.totalDocs) s.meta = `${toDo.totalDocs} to send`
  }

  const yours = panels.get('yours')!
  if (yours.sections.length) {
    yours.badge = yours.sections.length
  } else {
    yours.empty = {
      text: 'Features you build with Claude appear here: events, bookings, a shop, courses, anything.',
      href: `${admin}/build-a-feature`,
      cta: 'Build your first feature',
    }
  }

  const u = (user ?? {}) as { name?: string; email?: string; role?: string }
  const menuProps = {
    admin,
    panels: [...panels.values()],
    user: {
      name: u.name || u.email || 'You',
      email: u.email || '',
      role: u.role || '',
      initial: (u.name || u.email || 'U').trim().charAt(0).toUpperCase(),
    },
  }
  // The Sidebar is the only admin menu. (An older "menuStyle" choice, if a database still has
  // one, is ignored: everyone gets the Sidebar.)
  return <SidebarClient {...menuProps} />
}

export default Spine
