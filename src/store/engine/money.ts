/** Currencies. Prices are entered in the store's base currency; others use the rate set in Store settings. */

export type CurrencyInfo = { code: string; label: string; symbol: string; decimals: number }

/** Every currency the store can show and charge in. */
export const CURRENCIES: CurrencyInfo[] = [
  { code: 'EUR', label: 'Euro', symbol: '€', decimals: 2 },
  { code: 'USD', label: 'US dollar', symbol: '$', decimals: 2 },
  { code: 'GBP', label: 'British pound', symbol: '£', decimals: 2 },
  { code: 'CAD', label: 'Canadian dollar', symbol: 'CA$', decimals: 2 },
  { code: 'AUD', label: 'Australian dollar', symbol: 'A$', decimals: 2 },
  { code: 'NZD', label: 'New Zealand dollar', symbol: 'NZ$', decimals: 2 },
  { code: 'CHF', label: 'Swiss franc', symbol: 'CHF', decimals: 2 },
  { code: 'SEK', label: 'Swedish krona', symbol: 'kr', decimals: 2 },
  { code: 'NOK', label: 'Norwegian krone', symbol: 'kr', decimals: 2 },
  { code: 'DKK', label: 'Danish krone', symbol: 'kr', decimals: 2 },
  { code: 'PLN', label: 'Polish złoty', symbol: 'zł', decimals: 2 },
  { code: 'CZK', label: 'Czech koruna', symbol: 'Kč', decimals: 2 },
  { code: 'HUF', label: 'Hungarian forint', symbol: 'Ft', decimals: 2 },
  { code: 'RON', label: 'Romanian leu', symbol: 'lei', decimals: 2 },
  { code: 'JPY', label: 'Japanese yen', symbol: '¥', decimals: 0 },
  { code: 'CNY', label: 'Chinese yuan', symbol: '¥', decimals: 2 },
  { code: 'INR', label: 'Indian rupee', symbol: '₹', decimals: 2 },
  { code: 'SGD', label: 'Singapore dollar', symbol: 'S$', decimals: 2 },
  { code: 'HKD', label: 'Hong Kong dollar', symbol: 'HK$', decimals: 2 },
  { code: 'ZAR', label: 'South African rand', symbol: 'R', decimals: 2 },
  { code: 'BRL', label: 'Brazilian real', symbol: 'R$', decimals: 2 },
  { code: 'MXN', label: 'Mexican peso', symbol: 'MX$', decimals: 2 },
  { code: 'AED', label: 'UAE dirham', symbol: 'AED', decimals: 2 },
]

export const currencyInfo = (code?: string | null): CurrencyInfo =>
  CURRENCIES.find((c) => c.code === (code || '').toUpperCase()) || CURRENCIES[0]

/**
 * Prices the owner types in the admin are in the base currency's normal units (19.99).
 * This turns one into cents of the order's currency, using that currency's rate.
 */
export function toMinor(major: number | null | undefined, rate: number, to: CurrencyInfo): number {
  if (major === null || major === undefined || !Number.isFinite(major)) return 0
  return Math.round(major * (rate > 0 ? rate : 1) * 10 ** to.decimals)
}

/** Cents back to normal units, e.g. for spreadsheets. */
export const toMajor = (minor: number | null | undefined, c: CurrencyInfo) => (minor || 0) / 10 ** c.decimals

/** Formats cents as money, e.g. 1999 → €19.99 */
export function formatMoney(amount: number | null | undefined, code?: string | null, locale = 'en'): string {
  const c = currencyInfo(code)
  const value = (amount || 0) / 10 ** c.decimals
  try {
    return new Intl.NumberFormat(locale, {
      style: 'currency',
      currency: c.code,
      minimumFractionDigits: c.decimals,
      maximumFractionDigits: c.decimals,
    }).format(value)
  } catch {
    return `${c.symbol}${value.toFixed(c.decimals)}`
  }
}

/** "19.99" or "19,99" typed by someone → cents. Returns null when it is not a number. */
export function parseMoney(text: string | number | null | undefined, decimals = 2): number | null {
  if (text === null || text === undefined || text === '') return null
  if (typeof text === 'number') return Math.round(text * 10 ** decimals)
  const clean = String(text).trim().replace(/[^\d.,-]/g, '')
  if (!clean) return null
  const lastSep = Math.max(clean.lastIndexOf('.'), clean.lastIndexOf(','))
  const normalised =
    lastSep >= 0 && clean.length - lastSep - 1 <= decimals
      ? clean.slice(0, lastSep).replace(/[.,]/g, '') + '.' + clean.slice(lastSep + 1)
      : clean.replace(/[.,]/g, '')
  const n = Number(normalised)
  return Number.isFinite(n) ? Math.round(n * 10 ** decimals) : null
}
