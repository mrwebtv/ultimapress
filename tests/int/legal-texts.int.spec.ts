import fs from 'fs'
import path from 'path'
import { describe, expect, it } from 'vitest'

import { LICENCE_TEXT, TERMS_TEXT } from '@/legal/texts'
import { TERMS_DATE } from '@/utilities/terms'

const read = (f: string) => fs.readFileSync(path.join(process.cwd(), f), 'utf8').replace(/\r\n/g, '\n')

describe('Terms and Licence built into the site', () => {
  it('match TERMS.md and LICENSE (run node scripts/sync-legal.mjs after changing them)', () => {
    expect(TERMS_TEXT).toBe(read('TERMS.md'))
    expect(LICENCE_TEXT).toBe(read('LICENSE'))
  })
  it('show the same "Last updated" date as the version asked for', () => {
    expect(TERMS_TEXT).toContain(`Last updated: ${TERMS_DATE}`)
  })
})
