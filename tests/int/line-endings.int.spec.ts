import fs from 'fs'
import os from 'os'
import path from 'path'
import { afterEach, describe, expect, it } from 'vitest'

import { normalizeLineEndings, normalizeOwnVersion, withUnixLineEndings } from '@/siteCode/lineEndings'

const tree = (files: Record<string, string | Buffer>) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'up-lf-'))
  for (const [rel, body] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true })
    fs.writeFileSync(path.join(dir, rel), body)
  }
  return dir
}

describe('standard line endings for a site made on Windows', () => {
  const cwd = process.cwd()
  const env = process.env.UP_SITE_CODE_DIR
  afterEach(() => {
    process.chdir(cwd)
    if (env === undefined) delete process.env.UP_SITE_CODE_DIR
    else process.env.UP_SITE_CODE_DIR = env
  })

  it('converts text, leaves the rest', () => {
    const bin = Buffer.from([0, 13, 10, 1])
    const dir = tree({
      'src/a.ts': 'one\r\ntwo\r\n',
      'src/b.ts': 'one\ntwo\n',
      'public/logo.png': bin,
      'node_modules/x/y.js': 'a\r\n',
      '.next/z.js': 'a\r\n',
      '.env': 'A=1\r\n',
    })
    expect(normalizeLineEndings(dir)).toBe(1)
    expect(fs.readFileSync(path.join(dir, 'src/a.ts'), 'utf8')).toBe('one\ntwo\n')
    expect(fs.readFileSync(path.join(dir, 'public/logo.png')).equals(bin)).toBe(true)
    expect(fs.readFileSync(path.join(dir, 'node_modules/x/y.js'), 'utf8')).toBe('a\r\n')
    expect(fs.readFileSync(path.join(dir, '.next/z.js'), 'utf8')).toBe('a\r\n')
    expect(fs.readFileSync(path.join(dir, '.env'), 'utf8')).toBe('A=1\r\n')
    expect(normalizeLineEndings(dir)).toBe(0)
  })
  it('leaves text that is not UTF-8', () => {
    expect(withUnixLineEndings(Buffer.from([0xff, 13, 10]))).toBeNull()
  })
  it('only runs in a version kept by Site code', () => {
    const sc = tree({ 'releases/20260101-000000/src/a.ts': 'x\r\n', 'other/src/a.ts': 'x\r\n' })
    process.env.UP_SITE_CODE_DIR = sc
    process.chdir(path.join(sc, 'other'))
    expect(normalizeOwnVersion()).toBe(0)
    process.chdir(path.join(sc, 'releases/20260101-000000'))
    expect(normalizeOwnVersion()).toBe(1)
    delete process.env.UP_SITE_CODE_DIR
    expect(normalizeOwnVersion()).toBe(0)
  })
})
