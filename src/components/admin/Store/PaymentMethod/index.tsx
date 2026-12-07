'use client'

import React from 'react'
import { SelectInput, useField } from '@payloadcms/ui'
import type { DefaultCellComponentProps, TextFieldClientComponent } from 'payload'

type Option = { label: string; value: string }

/**
 * The way an order was paid, chosen from the shop's payment connectors (built in and the
 * site's own). Stored as text so a site can add connectors without a database change.
 */
export const PaymentMethodField: TextFieldClientComponent = (props) => {
  const { field, path } = props
  const options = ((props as unknown as { options?: Option[] }).options || []) as Option[]
  const { value, setValue } = useField<string>({ path: path || field.name })
  const all = value && !options.some((o) => o.value === value) ? [...options, { label: value, value }] : options
  return (
    <div className="field-type select" style={{ flex: '1 1 auto', width: field.admin?.width }}>
      <SelectInput
        name={field.name}
        path={path || field.name}
        label={field.label || 'Payment method'}
        options={all}
        value={value || ''}
        readOnly={Boolean(field.admin?.readOnly)}
        onChange={(o) => setValue(o && !Array.isArray(o) ? String((o as Option).value) : null)}
      />
    </div>
  )
}

export const PaymentMethodCell = (props: DefaultCellComponentProps & { labels?: Record<string, string> }) => {
  const v = String(props.cellData || '')
  return <span>{(props.labels || {})[v] || v}</span>
}
