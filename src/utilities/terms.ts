/**
 * The UltimaPress Terms and Conditions the first administrator accepts on the setup screen
 * when the site is installed (the version accepted is recorded on the account).
 * The full texts are built into the site (src/legal/texts.ts, from TERMS.md and LICENSE).
 * When the terms are revised: update TERMS.md, run node scripts/sync-legal.mjs, and set both
 * values below to the new "Last updated" date.
 */
export const TERMS_VERSION = '2026-12-06'
export const TERMS_DATE = '6 December 2026'

/** Request context that lets server code record an account's acceptance (a normal save keeps what was there). */
export const TERMS_ACCEPT_CONTEXT = 'upTermsAccept'
