import { useMemo, useState, type ReactNode } from 'react'
import { Dropdown } from '@/components/ui/Dropdown'
import { Pagination } from '@/components/ui/Pagination'
import { EmptyState } from '@/components/ui/States'

export interface Column<T> { key: string; header: string; render?: (row: T) => ReactNode; sort?: (row: T) => string | number }
interface Props<T> {
  columns: Column<T>[]; rows: T[]; rowKey: (row: T) => string; pageSize?: number
  selectable?: boolean; onSelectionChange?: (keys: string[]) => void; columnToggle?: boolean; empty?: string
}
const raw = <T,>(r: T, key: string) => (r as unknown as Record<string, unknown>)[key]

export function DataTable<T>({ columns, rows, rowKey, pageSize = 8, selectable, onSelectionChange, columnToggle, empty = 'No results.' }: Props<T>) {
  const [sort, setSort] = useState<{ key: string; dir: 1 | -1 } | null>(null)
  const [page, setPage] = useState(0)
  const [hidden, setHidden] = useState<string[]>([])
  const [sel, setSel] = useState<string[]>([])
  const shown = columns.filter((c) => !hidden.includes(c.key))
  const sorted = useMemo(() => {
    if (!sort) return rows
    const col = columns.find((c) => c.key === sort.key)
    const val = (r: T) => (col?.sort ? col.sort(r) : (raw(r, sort.key) as string | number))
    return [...rows].sort((a, b) => (val(a) > val(b) ? 1 : val(a) < val(b) ? -1 : 0) * sort.dir)
  }, [rows, sort, columns])
  const pages = Math.max(1, Math.ceil(sorted.length / pageSize))
  const cur = Math.min(page, pages - 1)
  const view = sorted.slice(cur * pageSize, (cur + 1) * pageSize)
  const pick = (keys: string[]) => { setSel(keys); onSelectionChange?.(keys) }
  const pageKeys = view.map(rowKey)
  const allOn = pageKeys.length > 0 && pageKeys.every((k) => sel.includes(k))
  if (rows.length === 0) return <EmptyState text={empty} />
  return (
    <>
      {columnToggle && <div className="row" style={{ marginBottom: 8, justifyContent: 'flex-end' }}><Dropdown label="Columns">
        {columns.map((c) => <label key={c.key} className="toggle"><input type="checkbox" checked={!hidden.includes(c.key)} onChange={() => setHidden((h) => (h.includes(c.key) ? h.filter((k) => k !== c.key) : [...h, c.key]))} />{c.header}</label>)}</Dropdown></div>}
      <div className="table-wrap"><table>
        <thead><tr>
          {selectable && <th><input type="checkbox" aria-label="Select all rows on page" checked={allOn} onChange={() => pick(allOn ? sel.filter((k) => !pageKeys.includes(k)) : [...new Set([...sel, ...pageKeys])])} /></th>}
          {shown.map((c) => <th key={c.key} aria-sort={sort?.key === c.key ? (sort.dir === 1 ? 'ascending' : 'descending') : 'none'}>
            <button onClick={() => setSort((s) => (s?.key === c.key ? { key: c.key, dir: (-s.dir) as 1 | -1 } : { key: c.key, dir: 1 }))}>{c.header}{sort?.key === c.key ? (sort.dir === 1 ? ' ▲' : ' ▼') : ''}</button></th>)}
        </tr></thead>
        <tbody>{view.map((r) => { const k = rowKey(r); return (
          <tr key={k}>
            {selectable && <td><input type="checkbox" aria-label={`Select row ${k}`} checked={sel.includes(k)} onChange={() => pick(sel.includes(k) ? sel.filter((x) => x !== k) : [...sel, k])} /></td>}
            {shown.map((c) => <td key={c.key}>{c.render ? c.render(r) : String(raw(r, c.key) ?? '')}</td>)}
          </tr>) })}</tbody>
      </table></div>
      <Pagination page={cur} pages={pages} total={sorted.length} onChange={setPage} />
    </>
  )
}
