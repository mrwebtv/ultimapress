'use client'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import React, { useCallback, useEffect, useRef, useState } from 'react'
import { useTheme } from '@payloadcms/ui'

import { ICONS, Icon, Moon, Sun } from './icons'
import { Chevron, sectionRuns, useBrowserLayoutEffect, useFolds } from './folds'
import type { SpinePanel, SpineSection } from './nodes'
import './sidebar.scss'

type User = { name: string; email: string; role: string; initial: string }
type Item = { key: string; label: string; href: string; meta?: string; external?: boolean }

/** The links of one section. */
const itemsOfSection = (s: SpineSection): Item[] =>
  s.title && s.href
    ? [{ key: s.key, label: s.title, href: s.href, meta: s.meta, external: s.external }]
    : s.rows.map((r) => ({ key: r.key, label: r.label, href: r.href, external: r.external }))

/** One flat list of links per panel. */
const itemsOf = (panel: SpinePanel): Item[] => panel.sections.flatMap(itemsOfSection)

const COLLAPSE_KEY = 'up-sidebar-collapsed'
/** Where the menu was scrolled to, for this browser tab (one value open, one collapsed). */
const SCROLL_KEY = 'up-sidebar-scroll'

/**
 * Scroll the menu just enough to show the current page's link (or, when its group is
 * folded, that group's heading). The section title stuck at the top is not counted as room.
 */
function revealActive(nav: HTMLElement) {
  let target = nav.querySelector<HTMLElement>('.up-sidebar__link.is-active')
  if (!target) return
  if (!target.offsetParent) target = target.closest('.up-sidebar__sub')?.querySelector<HTMLElement>('.up-sidebar__sub-head') ?? null
  if (!target || !target.offsetParent) return
  const box = nav.getBoundingClientRect()
  const r = target.getBoundingClientRect()
  const label = target.closest('.up-sidebar__group')?.querySelector<HTMLElement>('.up-sidebar__label')
  const top = box.top + (label && label.offsetParent ? label.offsetHeight : 0) + 4
  const bottom = box.bottom - 8
  if (r.top < top) nav.scrollTop -= top - r.top
  else if (r.bottom > bottom) nav.scrollTop += r.bottom - bottom
}

/**
 * The Sidebar: UltimaPress's admin menu, a list of sections down the left that can
 * collapse to a rail of icons. It keeps its scroll position from page to page.
 */
export function SidebarClient({ admin, panels, user }: { admin: string; panels: SpinePanel[]; user: User }) {
  const path = usePathname() || ''
  const { theme, setTheme } = useTheme()
  const [open, setOpen] = useState(false)
  const [collapsed, setCollapsed] = useState(false)
  const [ready, setReady] = useState(false)
  const { isFolded, toggle } = useFolds()
  const navRef = useRef<HTMLElement>(null)
  const scrollKey = `${SCROLL_KEY}${collapsed ? ':collapsed' : ''}`

  useEffect(() => setOpen(false), [path])

  // Collapsed or open is remembered on this computer. Read before the menu is painted.
  useBrowserLayoutEffect(() => {
    try {
      setCollapsed(window.localStorage.getItem(COLLAPSE_KEY) === '1')
    } catch {
      /* storage unavailable: start open */
    }
    setReady(true)
  }, [])

  // Keep the menu's place from page to page: put the saved scroll position back before the
  // menu is painted (no jump), then, only if the current page's link is out of view, scroll
  // just enough to show it. Also runs when the phone drawer opens.
  useBrowserLayoutEffect(() => {
    const nav = navRef.current
    if (!ready || !nav || !nav.clientHeight) return
    try {
      const saved = Number(window.sessionStorage.getItem(scrollKey))
      if (saved > 0) nav.scrollTop = saved
      revealActive(nav)
      // Saved here too: on a full page load the scroll event can come before React listens.
      window.sessionStorage.setItem(scrollKey, String(Math.round(nav.scrollTop)))
    } catch {
      /* storage unavailable: start at the top, still show the current page's link */
      revealActive(nav)
    }
  }, [ready, path, scrollKey, open])

  // Save the position as the menu is scrolled (at most once per frame).
  const frame = useRef(0)
  const onScroll = useCallback(() => {
    if (frame.current) return
    frame.current = window.requestAnimationFrame(() => {
      frame.current = 0
      const nav = navRef.current
      if (!nav || !nav.clientHeight) return
      try {
        window.sessionStorage.setItem(scrollKey, String(Math.round(nav.scrollTop)))
      } catch {
        /* storage unavailable: the position is not kept */
      }
    })
  }, [scrollKey])
  const toggleCollapsed = () =>
    setCollapsed((c) => {
      try {
        window.localStorage.setItem(COLLAPSE_KEY, c ? '0' : '1')
      } catch {
        /* storage unavailable: still toggles for this visit */
      }
      return !c
    })

  const isActive = (href: string) => {
    const clean = href.split('#')[0]
    if (clean === admin) return path === admin && !href.includes('#')
    return path === clean || path.startsWith(`${clean}/`)
  }

  const main = panels.filter((p) => p.key !== 'settings')
  const settings = panels.find((p) => p.key === 'settings')

  const link = (item: Item) => (
    <li key={item.key}>
      {item.external ? (
        <a href={item.href} target="_blank" rel="noreferrer" className="up-sidebar__link">
          {item.label}
        </a>
      ) : (
        <Link
          href={item.href}
          prefetch={false}
          className={`up-sidebar__link${isActive(item.href) ? ' is-active' : ''}`}
          aria-current={isActive(item.href) ? 'page' : undefined}
        >
          <span>{item.label}</span>
          {item.meta && <span className="up-sidebar__meta">{item.meta}</span>}
        </Link>
      )}
    </li>
  )

  const group = (panel: SpinePanel) => {
    const items = itemsOf(panel)
    if (!items.length && !panel.empty) return null
    const first = items[0]?.href || panel.empty?.href || admin
    const active = items.some((i) => !i.external && isActive(i.href))
    return (
      <div className="up-sidebar__group" key={panel.key}>
        {/* Collapsed: one icon per section, opening its first page. */}
        <Link
          href={first}
          prefetch={false}
          className={`up-sidebar__rail${active ? ' is-active' : ''}`}
          title={panel.label}
          aria-label={panel.label}
        >
          <Icon d={ICONS[panel.key]} size={18} />
          {panel.badge ? <span className="up-sidebar__dot" /> : null}
        </Link>
        <div className={`up-sidebar__label${panel.key === 'store' ? ' is-guided' : ''}`}>
          <Icon d={ICONS[panel.key]} size={15} />
          <span>{panel.label}</span>
          {panel.badge ? <span className="up-sidebar__badge">{panel.badge}</span> : null}
        </div>
        <ul className={panel.key === 'store' ? 'up-sidebar__guide' : undefined}>
          {sectionRuns(panel.sections).map((run, i) => {
            const runItems = run.sections.flatMap(itemsOfSection)
            if (!run.heading) return <React.Fragment key={`run-${i}`}>{runItems.map(link)}</React.Fragment>
            const foldKey = `${panel.key}:${run.heading}`
            const isOpen = !isFolded(foldKey)
            const id = `up-sidebar-sub-${panel.key}-${i}`
            return (
              <li key={foldKey} className="up-sidebar__sub">
                <button type="button" className="up-sidebar__sub-head" aria-expanded={isOpen} aria-controls={id} onClick={() => toggle(foldKey)}>
                  <span>{run.heading}</span>
                  {!isOpen && <span className="up-sidebar__meta">{runItems.length}</span>}
                  <Chevron open={isOpen} />
                </button>
                <ul id={id} hidden={!isOpen}>
                  {runItems.map(link)}
                </ul>
              </li>
            )
          })}
          {!items.length && panel.empty && (
            <li>
              <Link href={panel.empty.href} prefetch={false} className="up-sidebar__link is-muted">
                {panel.empty.cta}
              </Link>
            </li>
          )}
        </ul>
      </div>
    )
  }

  return (
    <aside className={`up-sidebar${open ? ' is-open' : ''}${collapsed ? ' is-collapsed' : ''}`} aria-label="Admin menu">
      <button
        type="button"
        className="up-sidebar__mobile"
        aria-expanded={open}
        aria-label={open ? 'Close menu' : 'Open menu'}
        onClick={() => setOpen((o) => !o)}
      >
        {open ? '×' : 'Menu'}
      </button>
      <div className="up-sidebar__inner">
        <Link href={admin} prefetch={false} className="up-sidebar__brand">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/brand/ultimapress-icon-192.png" alt="" width={28} height={28} />
          <span>UltimaPress</span>
        </Link>
        <button
          type="button"
          className="up-sidebar__collapse"
          onClick={toggleCollapsed}
          aria-expanded={!collapsed}
          aria-label={collapsed ? 'Open the menu' : 'Collapse the menu'}
          title={collapsed ? 'Open the menu' : 'Collapse the menu'}
        >
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d={collapsed ? 'M9 6l6 6-6 6' : 'M15 6l-6 6 6 6'} />
          </svg>
        </button>
        <nav className="up-sidebar__nav" ref={navRef} onScroll={onScroll}>
          {main.map(group)}
          {settings && group(settings)}
        </nav>
        <div className="up-sidebar__foot">
          <Link href={`${admin}/account`} prefetch={false} className="up-sidebar__me">
            <span className="up-sidebar__avatar">{user.initial}</span>
            <span className="up-sidebar__who">
              <strong>{user.name}</strong>
              <span>Your account</span>
            </span>
          </Link>
          <button
            type="button"
            className="up-sidebar__tool"
            onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
            aria-label="Switch colour mode"
          >
            {theme === 'dark' ? <Sun /> : <Moon />}
          </button>
          <Link href={`${admin}/logout`} prefetch={false} className="up-sidebar__tool up-sidebar__logout">
            Log out
          </Link>
        </div>
      </div>
    </aside>
  )
}
