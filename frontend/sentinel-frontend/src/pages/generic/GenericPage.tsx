import { plural } from '@/utils/text'
import { useMemo, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { getExtras, getPageConfig } from '@/services/pageService'
import { DataTable, type Column } from '@/components/tables/DataTable'
import { SeverityBadge } from '@/components/ui/SeverityBadge'
import { ErrorState, LoadingState } from '@/components/ui/States'
import { PageExtras } from './Extras'
import type { Severity } from '@/types'
import { sevRank } from '@/utils/severity'
import '@/components/ui/ui.css'

type Row = Record<string, string>

export default function GenericPage() {
  const { pathname } = useLocation()
  const { data, isLoading, error } = useQuery({ queryKey: ['page', pathname], queryFn: () => getPageConfig(pathname) })
  const { data: extras } = useQuery({ queryKey: ['extras'], queryFn: getExtras })
  const [q, setQ] = useState('')
  const [filter, setFilter] = useState('ALL')
  const cols = useMemo(() => (data?.columns ?? []).map((c) => { const [label, type] = c.split(':'); return { label, type } }), [data])
  const filterCol = cols.findIndex((c) => c.type === 'sev' || c.type === 'pill')
  const options = useMemo(() => (filterCol < 0 ? [] : [...new Set((data?.rows ?? []).map((r) => r[filterCol]))]), [data, filterCol])
  const rows = useMemo<Row[]>(() => (data?.rows ?? []).filter((r) => (filter === 'ALL' || r[filterCol] === filter) && r.join(' ').toLowerCase().includes(q.toLowerCase()))
    .map((r, i) => ({ _id: String(i), ...Object.fromEntries(r.map((v, j) => [`c${j}`, v])) })), [data, q, filter, filterCol])
  const columns: Column<Row>[] = cols.map((c, i) => ({
    key: `c${i}`, header: c.label,
    sort: c.type === 'sev' ? (r) => sevRank(r[`c${i}`]) : undefined,
    render: (r) => c.type === 'sev' ? <SeverityBadge severity={r[`c${i}`] as Severity} /> : c.type === 'pill' ? <span className="pill">{r[`c${i}`]}</span> : c.type === 'mono' ? <span className="mono">{r[`c${i}`]}</span> : r[`c${i}`],
  }))
  if (isLoading) return <LoadingState />
  if (error) return <ErrorState message={(error as Error).message} />
  if (!data) return <div className="page-head"><h1>Not built yet</h1></div>
  return (
    <>
      <div className="page-head"><h1>{data.title}</h1><p>{data.question}</p></div>
      <div className="grid grid--metrics">
        {data.metrics.map((m) => <div className="card" key={m.label}><div className="label">{m.label}</div><div className="metric" style={{ fontSize: m.value.length > 14 ? 'var(--text-md)' : undefined }}>{m.value}</div>{m.hint && <div className="hint">{m.hint}</div>}</div>)}
      </div>
      <PageExtras path={pathname} data={extras} />
      <div className="toolbar">
        <input type="search" aria-label="Search table" placeholder="Search…" value={q} onChange={(e) => setQ(e.target.value)} />
        {filterCol >= 0 && <select aria-label={`Filter by ${cols[filterCol].label}`} value={filter} onChange={(e) => setFilter(e.target.value)}><option value="ALL">All {plural(cols[filterCol].label)}</option>{options.map((o) => <option key={o}>{o}</option>)}</select>}
      </div>
      <section className="card"><DataTable columns={columns} rows={rows} rowKey={(r) => r._id} columnToggle /></section>
    </>
  )
}
