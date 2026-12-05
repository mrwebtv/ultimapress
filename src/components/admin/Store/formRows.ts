/**
 * The order's items from the form. In Payload's form an array field's own value is its
 * number of rows, not the rows; each row's fields are separate entries (items.0.title,
 * items.0.quantity…), so the rows are put back together from those.
 */
export function rowsFromForm(fields: Record<string, { value?: unknown } | undefined>, name: string): Record<string, unknown>[] {
  const rows: Record<string, unknown>[] = []
  const pattern = new RegExp(String.raw`^${name}\.(\d+)\.([^.]+)$`)
  for (const [path, field] of Object.entries(fields || {})) {
    const m = pattern.exec(path)
    if (!m) continue
    const i = Number(m[1])
    rows[i] = { ...(rows[i] || {}), [m[2]]: field?.value }
  }
  return rows.filter(Boolean)
}
