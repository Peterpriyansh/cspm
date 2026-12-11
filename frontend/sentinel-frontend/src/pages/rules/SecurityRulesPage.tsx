import { useState, useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { getSecurityRules, type SecurityRule } from '@/services/ruleService'
import { SeverityBadge } from '@/components/ui/SeverityBadge'
import { DataTable, type Column } from '@/components/tables/DataTable'
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/States'
import { sevRank } from '@/utils/severity'
import type { Severity } from '@/types'
import '@/components/ui/ui.css'

export default function SecurityRulesPage() {
  const { data, isLoading, error } = useQuery({
    queryKey: ['security-rules'],
    queryFn: getSecurityRules,
  })

  const [search, setSearch] = useState('')
  const [filterSeverity, setFilterSeverity] = useState('ALL')

  const columns: Column<SecurityRule>[] = [
    {
      key: 'severity',
      header: 'Severity',
      sort: (r) => sevRank(r.severity),
      render: (r) => <SeverityBadge severity={r.severity as Severity} />,
    },
    {
      key: 'ruleId',
      header: 'Rule ID',
      render: (r) => <span className="mono" style={{ fontWeight: 600 }}>{r.ruleId}</span>,
    },
    {
      key: 'name',
      header: 'Rule Title & Description',
      render: (r) => (
        <div>
          <div style={{ fontWeight: 600 }}>{r.name}</div>
          <div style={{ fontSize: '0.85rem', color: 'var(--color-text-subtle)', marginTop: 2 }}>
            {r.description}
          </div>
        </div>
      ),
    },
    {
      key: 'resourceType',
      header: 'Resource Type',
      render: (r) => <span className="pill">{r.resourceType}</span>,
    },
    {
      key: 'enabled',
      header: 'Status',
      render: (r) => (
        <span
          style={{
            fontSize: '0.8rem',
            padding: '2px 8px',
            borderRadius: 4,
            fontWeight: 600,
            background: r.enabled ? 'rgba(34, 197, 94, 0.15)' : 'rgba(255, 255, 255, 0.05)',
            color: r.enabled ? 'var(--color-success)' : 'var(--color-text-subtle)',
          }}
        >
          {r.enabled ? 'ACTIVE' : 'DISABLED'}
        </span>
      ),
    },
  ]

  const filteredRules = useMemo(() => {
    if (!data) return []
    return data.filter((r) => {
      const matchSearch =
        search === '' ||
        r.ruleId.toLowerCase().includes(search.toLowerCase()) ||
        r.name.toLowerCase().includes(search.toLowerCase()) ||
        r.description.toLowerCase().includes(search.toLowerCase()) ||
        r.resourceType.toLowerCase().includes(search.toLowerCase())

      const matchSev = filterSeverity === 'ALL' || r.severity === filterSeverity
      return matchSearch && matchSev
    })
  }, [data, search, filterSeverity])

  if (isLoading) return <LoadingState />
  if (error || !data) return <ErrorState message={(error as Error)?.message ?? 'Failed to load security rules'} />

  const critCount = data.filter((r) => r.severity === 'CRITICAL').length
  const highCount = data.filter((r) => r.severity === 'HIGH').length
  const medCount = data.filter((r) => r.severity === 'MEDIUM').length

  return (
    <>
      <div className="page-head">
        <h1>Security Rules</h1>
        <p>Active detection rules, misconfiguration logic, and baseline posture evaluators</p>
      </div>

      <div className="grid grid--metrics">
        <div className="card">
          <div className="label">Total Security Rules</div>
          <div className="metric">{data.length}</div>
          <div className="hint">Active rule engines</div>
        </div>
        <div className="card">
          <div className="label">Critical Severity Rules</div>
          <div className="metric" style={{ color: 'var(--severity-critical)' }}>{critCount}</div>
          <div className="hint">Zero-tolerance misconfigurations</div>
        </div>
        <div className="card">
          <div className="label">High Severity Rules</div>
          <div className="metric" style={{ color: 'var(--severity-high)' }}>{highCount}</div>
          <div className="hint">Privilege & logging exposure</div>
        </div>
        <div className="card">
          <div className="label">Medium & Low Rules</div>
          <div className="metric">{medCount}</div>
          <div className="hint">Encryption & backup baselines</div>
        </div>
      </div>

      <div className="toolbar" style={{ marginTop: '1.5rem', marginBottom: '1rem' }}>
        <input
          type="search"
          aria-label="Search rules"
          placeholder="Search security rules by ID, title, or resource type…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <select
          aria-label="Filter by severity"
          value={filterSeverity}
          onChange={(e) => setFilterSeverity(e.target.value)}
        >
          <option value="ALL">All Severities</option>
          <option value="CRITICAL">Critical</option>
          <option value="HIGH">High</option>
          <option value="MEDIUM">Medium</option>
          <option value="LOW">Low</option>
        </select>
      </div>

      <section className="card">
        {filteredRules.length === 0 ? (
          <EmptyState
            title="No matching security rules"
            message="Try refining your search query or severity filter."
          />
        ) : (
          <DataTable
            columns={columns}
            rows={filteredRules}
            rowKey={(r) => r.ruleId}
          />
        )}
      </section>
    </>
  )
}
