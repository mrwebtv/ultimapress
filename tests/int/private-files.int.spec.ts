import fs from 'fs'
import os from 'os'
import path from 'path'
import { beforeAll, describe, expect, it } from 'vitest'

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'up-files-'))
process.env.STORE_FILES_DIR = root

let readPrivateFile: (f: 'downloads' | 'customer-uploads', n: unknown) => Promise<Buffer | null>

beforeAll(async () => {
  fs.mkdirSync(path.join(root, 'downloads'), { recursive: true })
  fs.writeFileSync(path.join(root, 'downloads', 'My Ebook (v2).pdf'), 'ebook')
  fs.writeFileSync(path.join(root, 'secret.txt'), 'outside')
  ;({ readPrivateFile } = await import('@/store/collections/catalogue'))
})

describe('private store files', () => {
  it('reads a normal stored file, spaces and brackets included', async () => {
    expect((await readPrivateFile('downloads', 'My Ebook (v2).pdf'))?.toString()).toBe('ebook')
  })

  it('refuses anything that could leave the folder', async () => {
    for (const bad of ['../secret.txt', '..', '.', '', '/etc/passwd', 'a/../../secret.txt', '..\\secret.txt', '.hidden', 'x\u0000.pdf', null, 42]) {
      expect(await readPrivateFile('downloads', bad)).toBeNull()
    }
  })

  it('returns null for a missing file', async () => {
    expect(await readPrivateFile('downloads', 'nope.pdf')).toBeNull()
  })
})
