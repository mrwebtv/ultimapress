'use client'
import { useCallback, useEffect, useLayoutEffect, useState } from 'react'

import type { SpineSection } from './nodes'

const FOLDS_KEY = 'up-menu-folded'

/** A layout effect in the browser (runs before the menu is painted), a no-op on the server. */
export const useBrowserLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect

/**
 * Which sub-headings (e.g. Store > Catalogue) are folded. Everything is open by default;
 * the choice is remembered on this computer. It is read before the menu is painted, so the
 * menu has its final height when its scroll position is put back.
 */
export function useFolds() {
  const [folded, setFolded] = useState<string[]>([])
  useBrowserLayoutEffect(() => {
    try {
      const saved = JSON.parse(window.localStorage.getItem(FOLDS_KEY) || '[]')
      if (Array.isArray(saved)) setFolded(saved.filter((k): k is string => typeof k === 'string'))
    } catch {
      /* storage unavailable or unreadable: everything open */
    }
  }, [])
  const isFolded = useCallback((key: string) => folded.includes(key), [folded])
  const toggle = useCallback((key: string) => {
    setFolded((list) => {
      const next = list.includes(key) ? list.filter((k) => k !== key) : [...list, key]
      try {
        window.localStorage.setItem(FOLDS_KEY, JSON.stringify(next))
      } catch {
        /* storage unavailable: still folds for this visit */
      }
      return next
    })
  }, [])
  return { isFolded, toggle }
}

/** A panel's sections split into runs: sections before any sub-heading, then one run per sub-heading. */
export function sectionRuns(sections: SpineSection[]): { heading?: string; sections: SpineSection[] }[] {
  const runs: { heading?: string; sections: SpineSection[] }[] = []
  for (const s of sections) {
    const last = runs[runs.length - 1]
    if (s.heading || !last || (last.heading && !s.grouped)) runs.push({ heading: s.heading, sections: [s] })
    else last.sections.push(s)
  }
  return runs
}

export const Chevron = ({ open }: { open: boolean }) => (
  <svg
    width="12"
    height="12"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.4"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
    style={{ transition: 'transform 0.15s', transform: open ? 'rotate(90deg)' : 'none', flex: 'none' }}
  >
    <path d="M9 6l6 6-6 6" />
  </svg>
)
