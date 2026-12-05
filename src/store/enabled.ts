import type { Access, FieldAccess, Payload, PayloadRequest } from 'payload'

/**
 * The Store switch (Site Settings > Features > Store).
 *
 * Off by default. While it is off, every store collection and global is hidden in the
 * admin and refuses all API access (even for administrators), every shop page returns
 * 404 and nothing about the shop is rendered on the site. The data stays in the database,
 * so switching it back on brings everything back.
 *
 * The value lives in site-settings.enableStore. It is cached on globalThis (shared by every
 * bundle Next.js builds in the same server process) and refreshed every few seconds, and
 * immediately when Site Settings are saved.
 */
type StoreFlagState = { enabled: boolean; checkedAt: number; payload?: Payload; refreshing?: Promise<boolean> }

const g = globalThis as unknown as { __upStoreFlag?: StoreFlagState }
const state = (): StoreFlagState => (g.__upStoreFlag ??= { enabled: false, checkedAt: 0 })

const TTL = 5_000

async function load(payload: Payload): Promise<boolean> {
  try {
    const s = (await payload.findGlobal({ slug: 'site-settings', depth: 0, overrideAccess: true })) as {
      enableStore?: boolean | null
    }
    return Boolean(s?.enableStore)
  } catch {
    return false
  }
}

/** The switch, read from the database at most every few seconds. */
export async function isStoreEnabled(payload: Payload): Promise<boolean> {
  const s = state()
  s.payload ??= payload
  if (Date.now() - s.checkedAt < TTL) return s.enabled
  if (!s.refreshing) {
    s.refreshing = load(payload)
      .then((enabled) => {
        s.enabled = enabled
        s.checkedAt = Date.now()
        return enabled
      })
      .finally(() => {
        s.refreshing = undefined
      })
  }
  return s.refreshing
}

/**
 * The last known value, for places that cannot wait (admin.hidden). Starts a refresh in
 * the background when it is out of date.
 */
export function storeEnabledNow(): boolean {
  const s = state()
  if (s.payload && Date.now() - s.checkedAt >= TTL) void isStoreEnabled(s.payload)
  return s.enabled
}

/** Called when Site Settings are saved and when the server starts. */
export function setStoreEnabled(enabled: boolean, payload?: Payload) {
  const s = state()
  s.enabled = enabled
  s.checkedAt = Date.now()
  if (payload) s.payload = payload
}

/** For admin.hidden on store collections and globals. */
export const hiddenWhenStoreOff = () => !storeEnabledNow()

/**
 * Wraps an access function: nobody (not even an administrator) gets through while the
 * store is off. Local API calls with overrideAccess (the store's own code) still work.
 */
export const whenStore =
  (access: Access): Access =>
  async (args) => {
    if (!(await isStoreEnabled(args.req.payload))) return false
    return access(args)
  }

/** The same for fields, e.g. the store tab in Private Settings. */
export const whenStoreField =
  (access: FieldAccess): FieldAccess =>
  async (args) => {
    if (!(await isStoreEnabled(args.req.payload))) return false
    return access(args)
  }

/** For endpoints: a 404 response while the store is off, otherwise null. */
export async function storeOff(req: PayloadRequest): Promise<Response | null> {
  if (await isStoreEnabled(req.payload)) return null
  return Response.json({ error: 'Not found' }, { status: 404 })
}

/** Applies whenStore to every access function of a collection or global. */
export function gateAccess<T extends { access?: Record<string, unknown> }>(entity: T): T {
  const access = { ...(entity.access || {}) } as Record<string, Access>
  const staffOnly: Access = ({ req }) => Boolean(req.user && (req.user as { collection?: string }).collection === 'users')
  const fallback: Record<string, Access | undefined> = {
    readVersions: access.read,
    readDrafts: access.read,
    unlock: access.update,
  }
  for (const op of ['read', 'create', 'update', 'delete', 'readVersions', 'readDrafts', 'unlock'] as const) {
    access[op] = whenStore(access[op] || fallback[op] || staffOnly)
  }
  return { ...entity, access }
}
