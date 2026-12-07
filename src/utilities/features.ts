/**
 * How a site's own features plug into UltimaPress.
 *
 * Features live in src/features/ (one folder per feature) and are listed in
 * src/features/index.ts. UltimaPress reads that list here, so adding a feature never means
 * editing a core file, and updates never touch src/features/.
 */
import type { ComponentType } from 'react'
import type { PaymentConnector } from '@/store/payments/types'
import type { Block, CollectionConfig, Config, Endpoint, Field, GlobalConfig, Plugin } from 'payload'

/** What a connected AI (Build > AI connections) may do with a feature's collection or global. */
export type FeatureAIAccess = {
  /** Tells the AI what this is and how to fill it in. */
  description: string
  /** Defaults: find, create, update and delete for a collection; find and update for a global. */
  can?: { find?: boolean; create?: boolean; update?: boolean; delete?: boolean }
}

/** One collection's pages in the sitemap: each published document at `${prefix}${slug}`. */
export type FeatureSitemapEntry = { collection: string; prefix: string }

export type SiteFeatures = {
  /** New collections (give each `admin.group: 'Your features'` or another Spine group). */
  collections?: CollectionConfig[]
  globals?: GlobalConfig[]
  /** Page builder blocks, added to every page's Content. Their front-end parts go in src/features/blocks.tsx. */
  blocks?: Block[]
  /** API routes, each checking who is calling (see CLAUDE.md, Security). */
  endpoints?: Endpoint[]
  /** Extra Payload plugins. */
  plugins?: Plugin[]
  /** Collections and globals a connected AI can work on, by slug. */
  ai?: { collections?: Record<string, FeatureAIAccess>; globals?: Record<string, FeatureAIAccess> }
  /** Collections whose pages belong in the sitemap. */
  sitemap?: FeatureSitemapEntry[]
  /** Extra ways to pay in the shop (Realex, GoCardless...). See src/store/payments/types.ts. */
  payments?: PaymentConnector[]
}

/** Typed helper for src/features/index.ts. */
export const defineFeatures = (features: SiteFeatures): SiteFeatures => features

/** Front-end components for feature blocks, by block slug (src/features/blocks.tsx). */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type FeatureBlockComponents = Record<string, ComponentType<any>>

/** Adds the page builder blocks to the Pages "layout" field, wherever it sits (tabs, rows...). */
const addBlocks = (fields: Field[], blocks: Block[]): Field[] =>
  fields.map((field) => {
    if (field.type === 'blocks' && field.name === 'layout') {
      const have = new Set(field.blocks.map((b) => b.slug))
      return { ...field, blocks: [...field.blocks, ...blocks.filter((b) => !have.has(b.slug))] }
    }
    if (field.type === 'tabs') {
      return { ...field, tabs: field.tabs.map((tab) => ({ ...tab, fields: addBlocks(tab.fields, blocks) })) }
    }
    if ('fields' in field && Array.isArray(field.fields) && field.type !== 'array') {
      return { ...field, fields: addBlocks(field.fields, blocks) } as Field
    }
    return field
  })

/**
 * Adds the site's features to the config. First in the plugin list, so the store, the AI
 * connection and the other plugins see the features' collections like any other.
 */
export const featuresPlugin =
  (features: SiteFeatures): Plugin =>
  async (incoming: Config): Promise<Config> => {
    const blocks = features.blocks ?? []
    let config: Config = {
      ...incoming,
      collections: [
        ...(incoming.collections ?? []).map((c) =>
          c.slug === 'pages' && blocks.length ? { ...c, fields: addBlocks(c.fields, blocks) } : c,
        ),
        ...(features.collections ?? []),
      ],
      globals: [...(incoming.globals ?? []), ...(features.globals ?? [])],
      endpoints: [...(incoming.endpoints ?? []), ...(features.endpoints ?? [])],
    }
    for (const plugin of features.plugins ?? []) config = await plugin(config)
    return config
  }

const toCamelCase = (s: string) =>
  s.replace(/[-_\s]+(.)?/g, (_, c?: string) => (c ? c.toUpperCase() : '')).replace(/^(.)/, (_, c: string) => c.toLowerCase())

type MCPAccess = { enabled: true | Record<string, boolean>; description: string }

const mcpEntry = (access: FeatureAIAccess, isGlobal: boolean): MCPAccess => ({
  description: access.description,
  enabled: access.can
    ? isGlobal
      ? { find: access.can.find !== false, update: access.can.update !== false }
      : {
          find: access.can.find !== false,
          create: access.can.create !== false,
          update: access.can.update !== false,
          delete: access.can.delete !== false,
        }
    : true,
})

/** The features' entries for the MCP plugin (src/plugins/index.ts). */
export const featureMcp = (features: SiteFeatures) => ({
  collections: Object.fromEntries(
    Object.entries(features.ai?.collections ?? {}).map(([slug, a]) => [slug, mcpEntry(a, false)]),
  ),
  globals: Object.fromEntries(
    Object.entries(features.ai?.globals ?? {}).map(([slug, a]) => [slug, mcpEntry(a, true)]),
  ),
})

/** What a new AI connection may do with each feature (src/endpoints/claudeConnect.ts). */
export const featureConnectOps = (features: SiteFeatures): Record<string, Record<string, boolean>> => {
  const out: Record<string, Record<string, boolean>> = {}
  for (const [slug, a] of Object.entries(features.ai?.collections ?? {})) {
    const e = mcpEntry(a, false).enabled
    out[toCamelCase(slug)] = e === true ? { find: true, create: true, update: true, delete: true } : e
  }
  for (const [slug, a] of Object.entries(features.ai?.globals ?? {})) {
    const e = mcpEntry(a, true).enabled
    out[toCamelCase(slug)] = e === true ? { find: true, update: true } : e
  }
  return out
}
