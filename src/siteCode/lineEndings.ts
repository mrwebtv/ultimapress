import fs from 'fs'
import path from 'path'

/**
 * Gives the site's own code standard line endings (LF), once, when the site starts.
 *
 * Claude Code on Windows saves the files it rewrites with Windows line endings (CRLF). An update
 * compares the site's files with UltimaPress's line by line, so with CRLF every line of such a
 * file looked changed and the whole file had to go to Claude. With LF only the lines that were
 * really changed on both sides do.
 *
 * Only the folder this site runs from, and only when that is one of the versions kept by Site
 * code (data/site-code/releases/<id>). The built site (.next) and packages are not touched, so
 * the running site is not affected.
 */
const SKIP_DIRS = new Set(['node_modules', '.next', '.git', 'data', 'media', 'backups', 'test-results', 'playwright-report'])
const SKIP_PATHS = new Set(['public/media'])
const SKIP_FILE = /^(\.env(\..+)?|\.ultimapress-deploy\.json|tsconfig\.tsbuildinfo|.*\.(zip|tgz))$/
const MAX_BYTES = 5 * 1024 * 1024

/** The same text with LF line endings, or null when the file should be left as it is. */
export const withUnixLineEndings = (buf: Buffer): Buffer | null => {
  if (!buf.includes(13) || buf.subarray(0, 8000).includes(0)) return null
  const text = buf.toString('utf8')
  if (!Buffer.from(text, 'utf8').equals(buf)) return null // not UTF-8 text
  const fixed = text.replace(/\r\n/g, '\n')
  return fixed === text ? null : Buffer.from(fixed, 'utf8')
}

/** Converts the source files under `root`. Returns how many files were changed. */
export const normalizeLineEndings = (root: string): number => {
  let changed = 0
  const walk = (rel: string) => {
    let entries: fs.Dirent[] = []
    try {
      entries = fs.readdirSync(path.join(root, rel), { withFileTypes: true })
    } catch {
      return
    }
    for (const e of entries) {
      const p = rel ? `${rel}/${e.name}` : e.name
      if (e.isSymbolicLink()) continue
      if (e.isDirectory()) {
        if (!SKIP_DIRS.has(e.name) && !SKIP_PATHS.has(p)) walk(p)
        continue
      }
      if (!e.isFile() || SKIP_FILE.test(e.name)) continue
      const file = path.join(root, p)
      try {
        const stat = fs.statSync(file)
        if (stat.size > MAX_BYTES) continue
        const fixed = withUnixLineEndings(fs.readFileSync(file))
        if (!fixed) continue
        // Written next to the file, then swapped in, so a file is never left half written.
        const tmp = `${file}.up-lf`
        fs.writeFileSync(tmp, fixed, { mode: stat.mode })
        fs.renameSync(tmp, file)
        changed++
      } catch {
        /* a file that cannot be read or written stays as it is */
      }
    }
  }
  walk('')
  return changed
}

/** Runs the conversion for the version the site is running from, if Site code keeps it. */
export const normalizeOwnVersion = (): number => {
  const siteCode = process.env.UP_SITE_CODE_DIR || ''
  if (!siteCode) return 0
  const releases = path.resolve(siteCode, 'releases') + path.sep
  const here = path.resolve(process.cwd())
  if (!here.startsWith(releases) || path.dirname(here) + path.sep !== releases) return 0
  return normalizeLineEndings(here)
}
