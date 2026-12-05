import { CURRENCIES } from './engine/money'

/**
 * The currencies the ecommerce plugin knows about (used for its amount and currency
 * fields on orders, carts and transactions). Which ones customers can pick, and their
 * rates, is set in Store settings.
 */
export const pluginCurrencies = {
  defaultCurrency: 'EUR',
  supportedCurrencies: CURRENCIES.map((c) => ({ code: c.code, decimals: c.decimals, label: c.label, symbol: c.symbol })),
}
