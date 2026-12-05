'use client'

import { useEffect, useRef } from 'react'

/** Applies shop filters as soon as a box is ticked (text and price fields wait for Enter or Apply). */
export function AutoSubmit() {
  const ref = useRef<HTMLSpanElement>(null)
  useEffect(() => {
    const form = ref.current?.closest('form')
    if (!form) return
    const onChange = (e: Event) => {
      const t = e.target as HTMLElement
      if (t.hasAttribute('data-no-auto')) return
      form.querySelectorAll<HTMLInputElement>('input[name="page"]').forEach((i) => i.remove())
      form.requestSubmit()
    }
    form.addEventListener('change', onChange)
    return () => form.removeEventListener('change', onChange)
  }, [])
  return <span ref={ref} hidden />
}
