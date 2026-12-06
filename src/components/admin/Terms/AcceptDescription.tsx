'use client'

import React from 'react'

import { LegalLinks } from './LegalViewer.client'

/** Under the terms checkbox on the setup screen: the full texts open in a window, from the copy in the site. */
export function AcceptDescription() {
  return (
    <p style={{ margin: '6px 0 0', color: 'var(--theme-elevation-600)', lineHeight: 1.5, fontSize: 12 }}>
      <LegalLinks />. UltimaPress is free, self-hosted software provided as is: you are responsible for your website, its backups and its
      security.
    </p>
  )
}
