'use client'

import React, { useCallback, useEffect, useId, useRef, useState } from 'react'
import { createPortal } from 'react-dom'

import './confirm.scss'

/**
 * One in-page dialog for the whole site, instead of the browser's alert, confirm and prompt.
 * It follows the admin's look (and the site's theme on the shop), in light and dark mode.
 *
 *   const { confirm, ask, show, dialog } = useConfirm()
 *   if (!(await confirm({ title: 'Delete this backup?', confirmLabel: 'Delete', tone: 'danger' }))) return
 *   const name = await ask({ title: 'Name this template', input: { label: 'Name', defaultValue: 'My section' } })
 *   await show({ title: 'Copy this for Claude', copyText: text })
 *   return <>{dialog}...</>
 *
 * Keyboard: focus starts on the safe choice for dangerous actions (Cancel), otherwise on the
 * field or the confirm button; Tab stays inside; Enter confirms; Escape cancels.
 */
export type ConfirmOptions = {
  title: string
  /** One or two sentences under the title */
  message?: React.ReactNode
  /** A short list of exactly what will happen */
  details?: React.ReactNode[]
  confirmLabel?: string
  /** null hides Cancel (for a message with one button) */
  cancelLabel?: string | null
  tone?: 'default' | 'danger'
  /** Ask for a line of text (the dialog then returns it) */
  input?: { label: string; defaultValue?: string; placeholder?: string; maxLength?: number }
  /** Text shown selected, ready to copy (with a Copy button) */
  copyText?: string
}

type Pending = { options: ConfirmOptions; resolve: (value: string | null) => void }

export function useConfirm() {
  const [pending, setPending] = useState<Pending | null>(null)

  const open = useCallback(
    (options: ConfirmOptions) =>
      new Promise<string | null>((resolve) => {
        setPending({ options, resolve })
      }),
    [],
  )
  /** Resolves true when confirmed, false when cancelled. */
  const confirm = useCallback(async (options: ConfirmOptions) => (await open(options)) !== null, [open])
  /** Resolves with the text typed (trimmed), or null when cancelled or left empty. */
  const ask = useCallback(
    async (options: ConfirmOptions & { input: NonNullable<ConfirmOptions['input']> }) => {
      const v = await open(options)
      return v && v.trim() ? v.trim() : null
    },
    [open],
  )
  /** A message with one button (and optional text to copy). */
  const show = useCallback(async (options: ConfirmOptions) => {
    await open({ confirmLabel: 'Close', cancelLabel: null, ...options })
  }, [open])

  const finish = useCallback(
    (value: string | null) => {
      setPending((p) => {
        p?.resolve(value)
        return null
      })
    },
    [],
  )

  // In its own place on the page: inside Payload's edit form, the dialog's own form would
  // submit the document instead of confirming.
  const dialog = pending && typeof document !== 'undefined' ? createPortal(<ConfirmDialog options={pending.options} onDone={finish} />, document.body) : null
  return { confirm, ask, show, dialog }
}

function ConfirmDialog({ options, onDone }: { options: ConfirmOptions; onDone: (value: string | null) => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const copyRef = useRef<HTMLTextAreaElement>(null)
  const cancelRef = useRef<HTMLButtonElement>(null)
  const okRef = useRef<HTMLButtonElement>(null)
  const [value, setValue] = useState(options.input?.defaultValue ?? '')
  const [copied, setCopied] = useState(false)
  // What had focus when the dialog was asked for (read once, before the dialog takes focus).
  const [opener] = useState(() => (typeof document === 'undefined' ? null : (document.activeElement as HTMLElement | null)))
  const titleId = useId()
  const bodyId = useId()
  const danger = options.tone === 'danger'
  const cancelLabel = options.cancelLabel === undefined ? 'Cancel' : options.cancelLabel

  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (!d.open) d.showModal()
    // Start on the field, the text to copy, or the safe button.
    if (options.input) inputRef.current?.select()
    else if (options.copyText) copyRef.current?.select()
    else if (danger && cancelRef.current) cancelRef.current.focus()
    else okRef.current?.focus()
    return () => {
      // Close first (the page behind a modal cannot take focus), then give focus back to
      // what opened the dialog.
      if (d.open) d.close()
      if (opener && opener !== document.body && document.contains(opener)) opener.focus()
    }
  }, [danger, opener, options.copyText, options.input])

  const cancel = () => onDone(null)
  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    if (options.input) {
      if (!value.trim()) return inputRef.current?.focus()
      return onDone(value)
    }
    onDone('ok')
  }
  const copy = async () => {
    const text = options.copyText || ''
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
    } catch {
      // Clipboard blocked: the text is selected, ready for Ctrl+C / Cmd+C.
      copyRef.current?.select()
    }
  }

  return (
    <dialog
      ref={ref}
      className={`up-confirm${danger ? ' is-danger' : ''}`}
      aria-labelledby={titleId}
      aria-describedby={options.message || options.details ? bodyId : undefined}
      // Escape: the browser fires "cancel"; close our way so the promise is answered.
      onCancel={(e) => {
        e.preventDefault()
        cancel()
      }}
      // A click on the dimmed backdrop (outside the panel) cancels.
      onMouseDown={(e) => {
        if (e.target === ref.current) cancel()
      }}
    >
      <form className="up-confirm__panel" onSubmit={submit}>
        <h2 id={titleId} className="up-confirm__title">
          {options.title}
        </h2>
        {(options.message || options.details?.length) && (
          <div id={bodyId} className="up-confirm__body">
            {options.message && <p>{options.message}</p>}
            {options.details?.length ? (
              <ul className="up-confirm__details">
                {options.details.map((d, i) => (
                  <li key={i}>{d}</li>
                ))}
              </ul>
            ) : null}
          </div>
        )}
        {options.input && (
          <label className="up-confirm__field">
            <span>{options.input.label}</span>
            <input
              ref={inputRef}
              value={value}
              placeholder={options.input.placeholder}
              maxLength={options.input.maxLength ?? 120}
              onChange={(e) => setValue(e.target.value)}
              required
            />
          </label>
        )}
        {options.copyText !== undefined && (
          <textarea ref={copyRef} className="up-confirm__copy" readOnly value={options.copyText} rows={6} onFocus={(e) => e.currentTarget.select()} />
        )}
        <div className="up-confirm__actions">
          {options.copyText !== undefined && (
            <button type="button" className="up-confirm__btn" onClick={copy}>
              {copied ? 'Copied' : 'Copy'}
            </button>
          )}
          {cancelLabel !== null && (
            <button ref={cancelRef} type="button" className="up-confirm__btn" onClick={cancel}>
              {cancelLabel}
            </button>
          )}
          <button ref={okRef} type="submit" className="up-confirm__btn is-primary">
            {options.confirmLabel || 'OK'}
          </button>
        </div>
      </form>
    </dialog>
  )
}

export default useConfirm
