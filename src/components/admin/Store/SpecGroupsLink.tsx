import Link from 'next/link'
import React from 'react'

/**
 * Specification groups live inside Specifications (they have no menu link of their own):
 * pick or add a group on each specification, or open the full list from here.
 */
export function SpecGroupsLink() {
  return (
    <p style={{ margin: '0 0 16px', color: 'var(--theme-elevation-600)' }}>
      Specifications are shown in groups on product pages, such as &ldquo;Dimensions&rdquo; or &ldquo;Technical&rdquo;. Pick or add a group on
      each specification, or{' '}
      <Link href="/admin/collections/spec-groups" prefetch={false} style={{ textDecoration: 'underline' }}>
        manage the specification groups
      </Link>
      .
    </p>
  )
}

export default SpecGroupsLink
