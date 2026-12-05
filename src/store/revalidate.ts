import { revalidatePath, revalidateTag } from 'next/cache'
import type { PayloadRequest } from 'payload'

/**
 * Refreshing the public site from store hooks, made safe.
 *
 * Next refuses revalidateTag / revalidatePath while a page is rendering, and some saves
 * happen during a render: opening "Create new" on a product (drafts with autosave) makes
 * the first draft while the admin page renders. These helpers never throw: a call Next
 * refuses is skipped (nothing on the public site changed in that case anyway).
 */
export function refreshTag(tag: string): void {
  try {
    revalidateTag(tag, 'max')
  } catch {
    // Called during a render or outside a request: nothing to refresh.
  }
}

export function refreshPath(path: string, type?: 'layout' | 'page'): void {
  try {
    revalidatePath(path, type)
  } catch {
    // Called during a render or outside a request: nothing to refresh.
  }
}

type Saved = { _status?: unknown } | null | undefined

/**
 * True when a save cannot change the public site, so there is nothing to refresh:
 * the hook was asked not to, it is an autosave, or it is a draft of something that
 * was not published before (unpublishing still refreshes).
 */
export function skipRefresh(args: { doc?: Saved; previousDoc?: Saved; req: PayloadRequest }): boolean {
  const { doc, previousDoc, req } = args
  if (req.context?.disableRevalidate) return true
  const q = req.query as Record<string, unknown> | undefined
  if (q?.autosave === 'true' || q?.autosave === true) return true
  return doc?._status === 'draft' && previousDoc?._status !== 'published'
}
