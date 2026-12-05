import { describe, expect, it } from 'vitest'

import { applyCoupons, couponError, type Coupon, type CouponLine } from '@/store/engine/coupons'
import { formatMoney, parseMoney, toMinor, currencyInfo } from '@/store/engine/money'
import { checkQuantity, combinations, resolveOptions, saleActive, stockStatus, unitPrice } from '@/store/engine/pricing'
import { findZone, shippingRates, type ShippingZone } from '@/store/engine/shipping'
import { calcTax, matchRates, postcodeMatches, type TaxRate } from '@/store/engine/tax'
import { computeTotals } from '@/store/engine/totals'

const day = 24 * 60 * 60 * 1000

describe('prices', () => {
  it('uses the sale price only between its dates', () => {
    const now = new Date('2026-06-15T12:00:00Z')
    expect(saleActive({ price: 100, salePrice: 80 }, now)).toBe(true)
    expect(saleActive({ price: 100, salePrice: 80, saleStart: '2026-07-01' }, now)).toBe(false)
    expect(saleActive({ price: 100, salePrice: 80, saleEnd: '2026-06-01' }, now)).toBe(false)
    expect(saleActive({ price: 100, salePrice: 120 }, now)).toBe(false)
  })

  it('prefers the variant price, then group price, sale and quantity discount', () => {
    const product = {
      price: 2000,
      groupPrices: [{ group: 7, price: 1500 }],
      tierPrices: [
        { minQty: 10, type: 'percent' as const, value: 10 },
        { minQty: 50, type: 'fixed' as const, value: 1000 },
      ],
    }
    expect(unitPrice(product, null, 1).unit).toBe(2000)
    expect(unitPrice(product, { price: 2500 }, 1).unit).toBe(2500)
    expect(unitPrice(product, null, 1, { customerGroup: { id: 7 } }).unit).toBe(1500)
    expect(unitPrice(product, null, 1, { customerGroup: { id: 8, discountPercent: 20 } }).unit).toBe(1600)
    expect(unitPrice(product, null, 10).unit).toBe(1800)
    expect(unitPrice(product, null, 60).unit).toBe(1000)
    const sale = unitPrice({ price: 2000, salePrice: 1200 }, null, 1)
    expect(sale).toEqual({ unit: 1200, regular: 2000, onSale: true })
  })

  it('checks extra options and adds their prices', () => {
    const defs = [
      { id: 'a', label: 'Engraving', type: 'text' as const, extraPrice: 500, required: true, maxLength: 10 },
      { id: 'b', label: 'Wrap', type: 'checkbox' as const, extraPrice: 300 },
      { id: 'c', label: 'Box', type: 'select' as const, choices: [{ label: 'Wood', extraPrice: 1000 }, { label: 'Card' }] },
    ]
    expect(resolveOptions(defs, []).error).toMatch(/Engraving/)
    expect(resolveOptions(defs, [{ id: 'a', value: 'x'.repeat(11) }]).error).toMatch(/too long/)
    const ok = resolveOptions(defs, [
      { id: 'a', value: 'Hi' },
      { id: 'b', value: 'yes' },
      { id: 'c', value: 'Wood' },
    ])
    expect(ok.error).toBeUndefined()
    expect(ok.extra).toBe(1800)
    expect(resolveOptions(defs, [{ id: 'a', value: 'Hi' }, { id: 'c', value: 'Gold' }]).error).toMatch(/valid/)
  })

  it('makes every combination of attribute values', () => {
    expect(combinations([['S', 'M'], ['Red', 'Blue'], ['Cotton']])).toEqual([
      ['S', 'Red', 'Cotton'],
      ['S', 'Blue', 'Cotton'],
      ['M', 'Red', 'Cotton'],
      ['M', 'Blue', 'Cotton'],
    ])
    expect(combinations([])).toEqual([])
  })

  it('checks stock, backorders and min/max quantities', () => {
    expect(stockStatus({ manageStock: true, inventory: 0 })).toBe('out_of_stock')
    expect(stockStatus({ manageStock: true, inventory: 0, backorders: 'yes' })).toBe('backorder')
    expect(checkQuantity({ manageStock: true, inventory: 3 }, 4, 'Mug')).toMatch(/Only 3/)
    expect(checkQuantity({ manageStock: true, inventory: 0, backorders: 'notify' }, 4, 'Mug')).toBeNull()
    // Stock not tracked: always in stock and buyable, whatever the stock number says.
    expect(stockStatus({ manageStock: false, inventory: 0 })).toBe('in_stock')
    expect(stockStatus({ manageStock: false, inventory: -3, backorders: 'no' })).toBe('in_stock')
    expect(checkQuantity({ manageStock: false, inventory: 0 }, 5, 'Mug')).toBeNull()
    expect(checkQuantity({ minQty: 2 }, 1, 'Mug')).toMatch(/minimum/)
    expect(checkQuantity({ maxQty: 2 }, 3, 'Mug')).toMatch(/maximum/)
  })
})

describe('money', () => {
  it('converts base prices with a rate and formats them', () => {
    expect(toMinor(19.99, 1, currencyInfo('EUR'))).toBe(1999)
    expect(toMinor(10, 1.1, currencyInfo('USD'))).toBe(1100)
    expect(toMinor(10, 160, currencyInfo('JPY'))).toBe(1600)
    expect(formatMoney(1999, 'EUR')).toContain('19.99')
    expect(parseMoney('1.234,50')).toBe(123450)
    expect(parseMoney('19.99')).toBe(1999)
    expect(parseMoney('abc')).toBeNull()
  })
})

describe('tax', () => {
  const rates: TaxRate[] = [
    { name: 'VAT', country: 'IE', rate: 23 },
    { name: 'VAT', country: 'IE', rate: 13.5, taxClass: 'reduced' },
    { name: 'State tax', country: 'US', region: 'CA', rate: 7.25, shipping: true },
    { name: 'Local', country: 'US', region: 'CA', rate: 1, priority: 2, compound: true },
    { name: 'Sales tax', country: 'US', rate: 5 },
  ]

  it('picks the most specific rate per priority', () => {
    expect(matchRates(rates, { country: 'IE' }).map((r) => r.rate)).toEqual([23])
    expect(matchRates(rates, { country: 'IE' }, 'reduced').map((r) => r.rate)).toEqual([13.5])
    expect(matchRates(rates, { country: 'US', region: 'CA' }).map((r) => r.rate)).toEqual([7.25, 1])
    expect(matchRates(rates, { country: 'US', region: 'NY' }).map((r) => r.rate)).toEqual([5])
    expect(matchRates(rates, { country: 'FR' })).toEqual([])
  })

  it('adds tax on top or takes it out of the price', () => {
    expect(calcTax(10000, [rates[0]], false).tax).toBe(2300)
    expect(calcTax(12300, [rates[0]], true).tax).toBe(2300)
    // 7.25% then 1% compound on top of (price + 7.25%)
    expect(calcTax(10000, [rates[2], rates[3]], false).tax).toBe(725 + 107)
  })

  it('matches postcodes', () => {
    expect(postcodeMatches(['D0*'], 'D02 X285')).toBe(true)
    expect(postcodeMatches(['90000...90999'], '90210')).toBe(true)
    expect(postcodeMatches(['90000...90999'], '91000')).toBe(false)
    expect(postcodeMatches([], 'anything')).toBe(true)
  })
})

describe('shipping', () => {
  const zones: ShippingZone[] = [
    {
      id: 'world',
      name: 'Rest of the world',
      methods: [{ id: 'w', type: 'flat', title: 'International', cost: 2500 }],
    },
    {
      id: 'ie',
      name: 'Ireland',
      countries: ['IE'],
      methods: [
        { id: 'flat', type: 'flat', title: 'Standard', cost: 500 },
        { id: 'free', type: 'free', title: 'Free over €50', minAmount: 5000 },
        { id: 'kg', type: 'weight', title: 'Courier', weightRates: [{ upTo: 2, cost: 800 }, { upTo: 10, cost: 1500 }] },
        { id: 'each', type: 'per_item', title: 'Per item', cost: 100, perItemCost: 200 },
        { id: 'shop', type: 'pickup', title: 'Collect in store', taxable: false },
      ],
    },
  ]

  it('finds the zone, with "rest of the world" last', () => {
    expect(findZone(zones, { country: 'IE' })?.id).toBe('ie')
    expect(findZone(zones, { country: 'DE' })?.id).toBe('world')
  })

  it('works out each method', () => {
    const small = shippingRates(zones, { country: 'IE' }, { amount: 2000, weight: 1, itemCount: 3 })
    const byId = Object.fromEntries(small.map((r) => [r.methodId, r.cost]))
    expect(byId).toEqual({ flat: 500, kg: 800, each: 700, shop: 0 })
    const big = shippingRates(zones, { country: 'IE' }, { amount: 6000, weight: 20, itemCount: 1 })
    expect(big.find((r) => r.methodId === 'free')?.cost).toBe(0)
    expect(big.find((r) => r.methodId === 'kg')?.cost).toBe(1500)
  })

  it('passes on whether a method is taxed and whether its price includes VAT', () => {
    const z: ShippingZone[] = [
      {
        id: 'ie',
        name: 'Ireland',
        countries: ['IE'],
        methods: [
          { id: 'in', type: 'flat', title: 'Incl', cost: 500, priceIncludesTax: true },
          { id: 'ex', type: 'flat', title: 'Excl', cost: 500, priceIncludesTax: false },
          { id: 'store', type: 'flat', title: 'Not set', cost: 500 },
          { id: 'none', type: 'flat', title: 'No VAT', cost: 500, taxable: false },
        ],
      },
    ]
    const r = Object.fromEntries(shippingRates(z, { country: 'IE' }, { amount: 1000, weight: 0, itemCount: 1 }).map((x) => [x.methodId, x]))
    expect([r.in.includesTax, r.ex.includesTax, r.store.includesTax]).toEqual([true, false, null])
    expect([r.in.taxable, r.none.taxable]).toEqual([true, false])
  })
})

describe('coupons and totals', () => {
  const lines: (CouponLine & { unitPrice: number; shippable: boolean })[] = [
    { key: 'a', productId: 1, categoryIds: [10], total: 4000, quantity: 2, onSale: false, unitPrice: 2000, shippable: true },
    { key: 'b', productId: 2, categoryIds: [20], total: 1000, quantity: 1, onSale: true, unitPrice: 1000, shippable: true },
  ]

  it('applies percentage, fixed and product coupons', () => {
    expect(applyCoupons([{ code: 'P10', type: 'percent', amount: 10 }], lines).total).toBe(500)
    expect(applyCoupons([{ code: 'F', type: 'fixed_cart', amount: 1000 }], lines).total).toBe(1000)
    expect(applyCoupons([{ code: 'FP', type: 'fixed_product', amount: 300, products: [1] }], lines).total).toBe(600)
    expect(applyCoupons([{ code: 'CAT', type: 'percent', amount: 50, categories: [20] }], lines).total).toBe(500)
    expect(applyCoupons([{ code: 'BIG', type: 'fixed_cart', amount: 999999 }], lines).total).toBe(5000)
    expect(applyCoupons([{ code: 'SHIP', type: 'free_shipping' }], lines).freeShipping).toBe(true)
  })

  it('refuses coupons outside their rules', () => {
    const now = new Date()
    const base: Coupon = { code: 'X', type: 'percent', amount: 10 }
    const ctx = { subtotal: 5000, lines, now }
    expect(couponError({ ...base, expiresAt: new Date(now.getTime() - day) }, ctx)).toMatch(/expired/)
    expect(couponError({ ...base, minSpend: 6000 }, ctx)).toMatch(/minimum/)
    expect(couponError({ ...base, usageLimit: 1, usageCount: 1 }, ctx)).toMatch(/used up/)
    expect(couponError({ ...base, products: [99] }, ctx)).toMatch(/does not apply/)
    expect(couponError({ ...base, allowedEmails: ['*@shop.test'] }, { ...ctx, email: 'a@shop.test' })).toBeNull()
    expect(couponError({ ...base, individualUse: true }, { ...ctx, others: [base] })).toMatch(/together/)
    expect(couponError(base, ctx)).toBeNull()
  })

  it('adds everything up, with tax on top or included', () => {
    const rates: TaxRate[] = [{ name: 'VAT', country: 'IE', rate: 20, shipping: true }]
    const excl = computeTotals({
      lines,
      coupons: [{ code: 'P10', type: 'percent', amount: 10 }],
      taxRates: rates,
      taxLocation: { country: 'IE' },
      pricesIncludeTax: false,
      shipping: { cost: 500, taxable: true },
      giftCardAvailable: 1000,
    })
    expect(excl.subtotal).toBe(5000)
    expect(excl.discount).toBe(500)
    expect(excl.itemsTax).toBe(900)
    expect(excl.shippingTax).toBe(100)
    expect(excl.totalBeforePayments).toBe(5000 - 500 + 900 + 500 + 100)
    expect(excl.giftCard).toBe(1000)
    expect(excl.total).toBe(6000 - 1000)

    const incl = computeTotals({
      lines,
      coupons: [],
      taxRates: rates,
      taxLocation: { country: 'IE' },
      pricesIncludeTax: true,
      shipping: null,
    })
    expect(incl.total).toBe(5000)
    expect(incl.itemsTax).toBe(Math.round(4000 - 4000 / 1.2) + Math.round(1000 - 1000 / 1.2))

    const exempt = computeTotals({ lines, coupons: [], taxRates: rates, taxLocation: { country: 'IE' }, pricesIncludeTax: false, taxExempt: true })
    expect(exempt.tax).toBe(0)
  })
  describe('delivery VAT (Ireland, 23%, prices entered including VAT)', () => {
    const vat23: TaxRate[] = [{ name: 'VAT', country: 'IE', rate: 23, shipping: true }]
    const basket = [{ key: 'a', productId: 1, categoryIds: [], total: 1999, quantity: 1, onSale: false, unitPrice: 1999, shippable: true }]
    const tenOff: Coupon[] = [{ code: 'TEN', type: 'percent', amount: 10 }]
    const sum = (xs: { amount: number }[]) => xs.reduce((t, x) => t + x.amount, 0)
    const quote = (shipping: { cost: number; taxable: boolean; includesTax?: boolean | null }, pricesIncludeTax = true) =>
      computeTotals({ lines: basket, coupons: tenOff, taxRates: vat23, taxLocation: { country: 'IE' }, pricesIncludeTax, shipping })
    /** What the basket, order page, email and invoice show, added up. */
    const linesAddUp = (t: ReturnType<typeof computeTotals>, pricesIncludeTax = true) =>
      t.subtotal - t.discount + t.shipping + t.fees + (pricesIncludeTax ? 0 : sum(t.taxLines))
    const itemsVat = Math.round(1799 - 1799 / 1.23)

    it('taxable, price includes VAT: €19.99 − €2.00 + €5.00 = €22.99, VAT inside delivery', () => {
      const t = quote({ cost: 500, taxable: true, includesTax: true })
      expect(t.subtotal).toBe(1999)
      expect(t.discount).toBe(200)
      expect(t.shipping).toBe(500)
      expect(t.shippingCharged).toBe(500)
      expect(t.shippingTax).toBe(Math.round(500 - 500 / 1.23))
      expect(t.total).toBe(2299)
      expect(linesAddUp(t)).toBe(t.total)
      expect(t.itemsTax).toBe(itemsVat)
      expect(t.taxLines).toEqual([{ name: 'VAT', rate: 23, amount: itemsVat + t.shippingTax, compound: false }])
      expect(t.tax).toBe(sum(t.taxLines))
    })

    it('taxable, price excludes VAT: delivery is shown as €6.15 (VAT added) and the lines add up', () => {
      const t = quote({ cost: 500, taxable: true, includesTax: false })
      expect(t.shippingTax).toBe(115)
      expect(t.shippingCharged).toBe(615)
      expect(t.shipping).toBe(615)
      expect(t.total).toBe(1999 - 200 + 615)
      expect(linesAddUp(t)).toBe(t.total)
      expect(t.tax).toBe(itemsVat + 115)
      expect(sum(t.taxLines)).toBe(t.tax)
    })

    it('not taxable: no VAT on delivery, charged as entered', () => {
      const t = quote({ cost: 500, taxable: false, includesTax: false })
      expect(t.shippingTax).toBe(0)
      expect(t.shipping).toBe(500)
      expect(t.total).toBe(2299)
      expect(linesAddUp(t)).toBe(t.total)
      expect(t.tax).toBe(itemsVat)
    })

    it('a method with no setting follows the store; a customer who pays no tax pays none on delivery', () => {
      expect(quote({ cost: 500, taxable: true }).total).toBe(2299)
      expect(quote({ cost: 500, taxable: true, includesTax: null }, false).shippingTax).toBe(115)
      const exempt = computeTotals({ lines: basket, coupons: tenOff, taxRates: vat23, taxLocation: { country: 'IE' }, pricesIncludeTax: true, taxExempt: true, shipping: { cost: 500, taxable: true, includesTax: false } })
      expect(exempt.tax).toBe(0)
      expect(exempt.total).toBe(2299)
    })

    it('in a store with prices excluding VAT, delivery is shown without VAT and its VAT is in the tax lines', () => {
      for (const includesTax of [true, false]) {
        const t = quote({ cost: 500, taxable: true, includesTax }, false)
        expect(t.shippingCharged).toBe(includesTax ? 500 : 615)
        expect(t.shipping).toBe(t.shippingCharged - t.shippingTax)
        expect(linesAddUp(t, false)).toBe(t.total)
      }
    })
  })
})
