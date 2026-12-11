import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { Search } from 'lucide-react'
import { useScope } from '@/app/providers/ScopeProvider'
import { globalSearch } from '@/services/searchService'

export function GlobalSearch() {
  const { selectedAccountId } = useScope()
  const [q, setQ] = useState('')
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLInputElement>(null)
  const { data } = useQuery({
    queryKey: ['search', q, selectedAccountId],
    queryFn: () => globalSearch(q, selectedAccountId),
    enabled: q.trim().length >= 2,
  })
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); ref.current?.focus() }
      if (e.key === 'Escape') { setOpen(false); ref.current?.blur() }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
  const groups = (data ?? []).reduce<Record<string, typeof data>>((g, r) => ({ ...g, [r.type]: [...(g[r.type] ?? []), r] }), {})
  return (
    <div className="search" onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false) }}>
      <Search size={14} aria-hidden="true" />
      <input ref={ref} type="search" placeholder="Search…  Ctrl+K" aria-label="Global search" value={q} onFocus={() => setOpen(true)} onChange={(e) => { setQ(e.target.value); setOpen(true) }} />
      {open && q.trim().length >= 2 && (
        <div className="dropdown" style={{ left: 0, right: 'auto' }}>
          {data && data.length === 0 && <p className="hint" style={{ padding: 12 }}>No results for “{q}”.</p>}
          {Object.entries(groups).map(([type, items]) => (
            <div key={type}><div className="dropdown__group">{type}s</div>
              {items?.map((r) => <Link key={r.to + r.sub} to={r.to} className="dropdown__item" onClick={() => { setOpen(false); setQ('') }}><span>{r.label}</span><span className="hint mono">{r.sub}</span></Link>)}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
