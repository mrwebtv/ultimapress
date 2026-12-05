import { describe, expect, it } from 'vitest'

import { requireTwoFactor } from '@/security/twoFactor'

// The password check that confirms an update or restore (src/utilities/confirmPassword.ts)
// must not need the 6-digit code again, but a normal login still must.
const user = { id: 7, email: 'a@b.c', twoFactorEnabled: true, twoFactorSecret: 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ' }
const req = { data: {}, headers: new Headers() }
const run = (context: Record<string, unknown>) =>
  requireTwoFactor({ user, req, context, collection: {} } as never)

describe('two-factor and the password re-check', () => {
  it('a normal login without the code is refused', async () => {
    await expect(run({})).rejects.toThrow(/6-digit code/)
  })
  it('the re-check for the same account passes', async () => {
    await expect(run({ upPasswordRecheck: 7 })).resolves.toBe(user)
  })
  it('the re-check for another account is still refused', async () => {
    await expect(run({ upPasswordRecheck: 8 })).rejects.toThrow(/6-digit code/)
    await expect(run({ upPasswordRecheck: true })).rejects.toThrow(/6-digit code/)
  })
})
