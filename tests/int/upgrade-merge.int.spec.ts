import fs from 'fs'
import os from 'os'
import path from 'path'
import { describe, expect, it } from 'vitest'

import { filesWithConflictMarkers, mergeSites, toLF } from '../../docker/upgrade.mjs'

const tree = (files: Record<string, string>) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'up-merge-test-'))
  for (const [rel, text] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true })
    fs.writeFileSync(path.join(dir, rel), text)
  }
  return dir
}

describe('updates on sites made on Windows', () => {
  const base = 'a\nb\nc\nd\ne\n'
  it('a file with Windows line endings merges line by line', () => {
    const ours = tree({ 'src/x.ts': 'a\r\nb\r\nMINE\r\nd\r\ne\r\n' })
    const theirs = tree({ 'src/x.ts': 'a\nb\nc\nd\nNEW\n' })
    const out = path.join(os.tmpdir(), `up-merge-out-${Date.now()}`)
    const r = mergeSites({ base: tree({ 'src/x.ts': base }), ours, theirs, out, baseVersion: '1.0.0', newVersion: '1.1.0' })
    expect(r.conflicts).toEqual([])
    expect(fs.readFileSync(path.join(out, 'src/x.ts'), 'utf8')).toBe('a\nb\nMINE\nd\nNEW\n')
  })
  it('a file that only changed its line endings counts as unchanged', () => {
    const out = path.join(os.tmpdir(), `up-merge-out2-${Date.now()}`)
    const r = mergeSites({
      base: tree({ 'src/x.ts': base }),
      ours: tree({ 'src/x.ts': base.replace(/\n/g, '\r\n') }),
      theirs: tree({ 'src/x.ts': 'a\nb\nc\nd\nNEW\n' }),
      out,
      baseVersion: '1.0.0',
      newVersion: '1.1.0',
    })
    expect(r.conflicts).toEqual([])
    expect(fs.readFileSync(path.join(out, 'src/x.ts'), 'utf8')).toBe('a\nb\nc\nd\nNEW\n')
  })
  it('leaves binary files alone', () => {
    const bin = Buffer.from([0, 13, 10, 1])
    expect(toLF(bin).equals(bin)).toBe(true)
  })
})

describe('uploads that still have update conflicts', () => {
  it('finds the marked files, and nothing else', () => {
    const dir = tree({
      'src/a.ts': '<<<<<<< your site\nx\n=======\ny\n>>>>>>> UltimaPress 1.2.0\n',
      'src/b.ts': 'const s = "<<<<<<< not at the start"\n',
      'README.md': 'Title\n=======\n',
    })
    expect(filesWithConflictMarkers(dir)).toEqual(['src/a.ts'])
  })
})

describe("the site's own features (src/features/)", () => {
  const run = (base: Record<string, string>, ours: Record<string, string>, theirs: Record<string, string>) => {
    const out = path.join(os.tmpdir(), `up-merge-features-${Date.now()}-${Math.random()}`)
    const r = mergeSites({ base: tree(base), ours: tree(ours), theirs: tree(theirs), out, baseVersion: '1.2.3', newVersion: '1.2.4' })
    return { r, read: (rel: string) => fs.readFileSync(path.join(out, rel), 'utf8') }
  }
  it("keeps the site's list, even if UltimaPress's blank one changed", () => {
    const { r, read } = run(
      { 'src/features/index.ts': 'blank\n' },
      { 'src/features/index.ts': 'my events\n' },
      { 'src/features/index.ts': 'new blank\n' },
    )
    expect(r.conflicts).toEqual([])
    expect(read('src/features/index.ts')).toBe('my events\n')
  })
  it('adds the blank list to a site that never had one', () => {
    const { r, read } = run({ 'src/x.ts': 'x\n' }, { 'src/x.ts': 'x\n' }, { 'src/x.ts': 'x\n', 'src/features/index.ts': 'blank\n' })
    expect(r.conflicts).toEqual([])
    expect(read('src/features/index.ts')).toBe('blank\n')
  })
  it('asks when a site made its own src/features/index.ts before UltimaPress shipped one', () => {
    const { r } = run({}, { 'src/features/index.ts': 'mine\n' }, { 'src/features/index.ts': 'blank\n' })
    expect(r.conflicts.map((c: { file: string }) => c.file)).toEqual(['src/features/index.ts'])
  })
})
