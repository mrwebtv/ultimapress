#!/usr/bin/env node
/**
 * Copies TERMS.md and LICENSE into src/legal/texts.ts, so the full Terms and Conditions and the
 * Licence are built into the site and shown on the setup screen without any outside website.
 * Run after changing either file:   node scripts/sync-legal.mjs
 * (tests/int/legal-texts.int.spec.ts fails while the copies differ.)
 */
import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const read = (f) => fs.readFileSync(path.join(root, f), 'utf8').replace(/\r\n/g, '\n')
const out = `// Made by scripts/sync-legal.mjs from TERMS.md and LICENSE. Do not edit by hand.
export const TERMS_TEXT = ${JSON.stringify(read('TERMS.md'))}

export const LICENCE_TEXT = ${JSON.stringify(read('LICENSE'))}
`
fs.writeFileSync(path.join(root, 'src/legal/texts.ts'), out)
console.log('src/legal/texts.ts updated from TERMS.md and LICENSE')
