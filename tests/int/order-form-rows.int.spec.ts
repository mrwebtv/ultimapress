import { describe, expect, it } from 'vitest'

import { rowsFromForm } from '@/components/admin/Store/formRows'

describe('order screen: items from the form', () => {
  it('puts the rows back together (the array field itself only holds the row count)', () => {
    // What Payload's form holds for an order with two items.
    const fields = {
      items: { value: 2 },
      'items.0.id': { value: 'a' },
      'items.0.title': { value: 'Mug' },
      'items.0.quantity': { value: 2 },
      'items.0.total': { value: 1999 },
      'items.0.options.0.label': { value: 'Colour' },
      'items.1.id': { value: 'b' },
      'items.1.title': { value: 'Tea' },
      'items.1.quantity': { value: 1 },
      amount: { value: 2299 },
    }
    const rows = rowsFromForm(fields, 'items')
    expect(rows).toEqual([
      { id: 'a', title: 'Mug', quantity: 2, total: 1999 },
      { id: 'b', title: 'Tea', quantity: 1 },
    ])
    // The refund dialog adds these up: it needs a real list.
    expect(rows.reduce((t, r) => t + Number(r.total || 0), 0)).toBe(1999)
  })

  it('gives an empty list for an order with no items or no form yet', () => {
    expect(rowsFromForm({ items: { value: 0 } }, 'items')).toEqual([])
    expect(rowsFromForm({}, 'items')).toEqual([])
    expect(rowsFromForm(undefined as never, 'items')).toEqual([])
  })
})
