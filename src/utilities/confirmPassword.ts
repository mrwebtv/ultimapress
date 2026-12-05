import type { PayloadRequest } from 'payload'

export type PasswordCheck = { ok: true } | { ok: false; error: string; status: number }

/**
 * Checks `password` against the logged-in administrator's own password, to confirm an update or
 * a restore. That administrator is already logged in, and that login passed two-factor, so the
 * check does not ask for the 6-digit code again: `upPasswordRecheck` (the same account's id) is
 * set here only, in server code, never from a request (see requireTwoFactor).
 */
export async function confirmPassword(req: PayloadRequest, password: unknown): Promise<PasswordCheck> {
  const me = req.user as { id?: number | string; email?: string; collection?: string } | null
  const email = me?.email
  if (!me || !email || me.collection !== 'users') {
    return { ok: false, error: 'Log in again, then try once more.', status: 403 }
  }
  if (typeof password !== 'string' || !password || password.length > 500) {
    return { ok: false, error: 'Wrong password.', status: 403 }
  }
  try {
    await req.payload.login({
      collection: 'users',
      data: { email, password },
      context: { upPasswordRecheck: me.id },
    })
    return { ok: true }
  } catch (err) {
    if ((err as { name?: string })?.name === 'LockedAuth') {
      return {
        ok: false,
        error: 'Too many wrong passwords, so your account is locked for 15 minutes. Wait, then try again.',
        status: 429,
      }
    }
    return { ok: false, error: 'Wrong password.', status: 403 }
  }
}
