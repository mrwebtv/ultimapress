/**
 * The Spine: UltimaPress's admin menu, drawn as the Sidebar (Sidebar.client.tsx).
 *
 * Every collection and global lands under one section, chosen by its `admin.group`:
 *   'Write' | 'Store' | 'Media' | 'Design' | 'Grow' | 'Build' | 'Settings'
 * Any other group (or none) lands in "Your features", so new features built
 * with Claude always show up somewhere. Settings come last.
 */
export type SpineNodeKey = 'dashboard' | 'write' | 'store' | 'media' | 'design' | 'grow' | 'build' | 'yours' | 'settings'

export const SPINE_GROUPS: Record<string, SpineNodeKey> = {
  write: 'write',
  store: 'store',
  media: 'media',
  design: 'design',
  grow: 'grow',
  build: 'build',
  settings: 'settings',
  'your features': 'yours',
}

export const SPINE_NODES: { key: SpineNodeKey; label: string; hint: string }[] = [
  { key: 'dashboard', label: 'Dashboard', hint: 'Home' },
  { key: 'write', label: 'Write', hint: 'Pages and posts' },
  // Only shown while the Store switch (Site Settings > Features) is on.
  { key: 'store', label: 'Store', hint: 'Products and orders' },
  { key: 'media', label: 'Media', hint: 'Images and files' },
  { key: 'design', label: 'Design', hint: 'Look and feel' },
  { key: 'grow', label: 'Grow', hint: 'Visitors and SEO' },
  { key: 'build', label: 'Build', hint: 'With Claude' },
  { key: 'yours', label: 'Your features', hint: 'Built with Claude' },
]

export type SpineRow = {
  key: string
  label: string
  href: string
  meta?: string
  external?: boolean
}

export type SpineSection = {
  key: string
  /** A heading shown above this section, starting a group of sections (Store: Catalogue, Marketing…). */
  heading?: string
  /** Part of a headed group: no divider line between it and the section above. */
  grouped?: boolean
  title?: string
  href?: string
  /** The title link opens in a new tab (e.g. View shop). */
  external?: boolean
  count?: number
  meta?: string
  newHref?: string
  rows: SpineRow[]
}

export type SpinePanel = {
  key: SpineNodeKey
  label: string
  hint: string
  badge?: number
  sections: SpineSection[]
  empty?: { text: string; href: string; cta: string }
}
