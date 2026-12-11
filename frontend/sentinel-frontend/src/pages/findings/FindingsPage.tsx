import { plural } from '@/utils/text'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { useScope } from '@/app/providers/ScopeProvider'

import { getFindings } from '@/services/findingService'
import { DataTable, type Column } from '@/components/tables/DataTable'
import { SeverityBadge } from '@/components/ui/SeverityBadge'
import { useToast } from '@/components/ui/Toast'
import { ErrorState, LoadingState } from '@/components/ui/States'

import type { Finding, Severity } from '@/types'
import { SEVERITY_ORDER, sevRank } from '@/utils/severity'

import '@/components/ui/ui.css'

const columns: Column<Finding>[] = [
  {
    key: 'severity',
    header: 'Severity',
    sort: (f) => sevRank(f.severity),
    render: (f) => <SeverityBadge severity={f.severity} />,
  },

  {
    key: 'id',
    header: 'ID',
    render: (f) => (
      <Link className="mono" to={`/findings/${f.id}`}>
        {f.id}
      </Link>
    ),
  },

  {
    key: 'title',
    header: 'Finding',
  },

  {
    key: 'resource',
    header: 'Resource',
    render: (f) => (
      <span className="mono">
        {f.resource}
      </span>
    ),
  },

  {
    key: 'account',
    header: 'Account',
  },

  {
    key: 'service',
    header: 'Service',
  },

  {
    key: 'status',
    header: 'Status',
    render: (f) => (
      <span className="pill">
        {f.status.replace('_', ' ')}
      </span>
    ),
  },

  {
    key: 'rule',
    header: 'Rule',
    render: (f) => (
      <span className="mono">
        {f.rule}
      </span>
    ),
  },
]

export default function FindingsPage() {
  const { selectedAccountId } = useScope()
  const {
    data,
    isLoading,
    error,
  } = useQuery({
    queryKey: ['findings', selectedAccountId],
    queryFn: () => getFindings(selectedAccountId),
  })

  const [q, setQ] = useState('')
  const [sev, setSev] = useState('ALL')
  const [status, setStatus] = useState('ALL')
  const [service, setService] = useState('ALL')
  const [selected, setSelected] = useState<string[]>([])

  const toast = useToast()

  const uniq = (key: 'status' | 'service') =>
    [
      ...new Set(
        (data ?? []).map((finding) => finding[key])
      ),
    ].sort()

  const rows = useMemo(() => {
    return (data ?? [])
      .filter((finding) => {
        const matchesSeverity =
          sev === 'ALL' ||
          finding.severity === sev

        const matchesStatus =
          status === 'ALL' ||
          finding.status === status

        const matchesService =
          service === 'ALL' ||
          finding.service === service

        const searchText =
          `${finding.title} ${finding.resource} ${finding.id} ${finding.account}`
            .toLowerCase()

        const matchesSearch =
          searchText.includes(q.toLowerCase())

        return (
          matchesSeverity &&
          matchesStatus &&
          matchesService &&
          matchesSearch
        )
      })
      .sort(
        (a, b) =>
          sevRank(a.severity) -
          sevRank(b.severity)
      )
  }, [data, q, sev, status, service])

  if (isLoading) {
    return <LoadingState />
  }

  if (error) {
    return (
      <ErrorState
        message={
          error instanceof Error
            ? error.message
            : 'Failed to load findings'
        }
      />
    )
  }

  const selectFilter = (
    label: string,
    value: string,
    setValue: (value: string) => void,
    options: string[]
  ) => (
    <select
      aria-label={`${label} filter`}
      value={value}
      onChange={(event) =>
        setValue(event.target.value)
      }
    >
      <option value="ALL">
        All {plural(label)}
      </option>

      {options.map((option) => (
        <option
          key={option}
          value={option}
        >
          {option}
        </option>
      ))}
    </select>
  )

  return (
    <>
      <div className="page-head">
        <h1>Findings</h1>

        <p>
          What security problems exist? ·{' '}
          {rows.length} shown
        </p>
      </div>

      <div className="toolbar">
        <input
          type="search"
          placeholder="Search title, resource, ID, account…"
          aria-label="Search findings"
          value={q}
          onChange={(event) =>
            setQ(event.target.value)
          }
        />

        {selectFilter(
          'Severity',
          sev,
          setSev,
          SEVERITY_ORDER as Severity[]
        )}

        {selectFilter(
          'Status',
          status,
          setStatus,
          uniq('status')
        )}

        {selectFilter(
          'Service',
          service,
          setService,
          uniq('service')
        )}
      </div>

      {selected.length > 0 && (
        <div
          className="bulk"
          role="status"
        >
          {selected.length} selected

          <button
            className="btn"
            onClick={() =>
              toast(
                `${selected.length} findings marked resolved (simulated)`
              )
            }
          >
            Mark resolved
          </button>

          <button
            className="btn"
            onClick={() =>
              toast(
                `${selected.length} findings assigned (simulated)`
              )
            }
          >
            Assign
          </button>
        </div>
      )}

      <section className="card">
        <DataTable
          columns={columns}
          rows={rows}
          rowKey={(finding) => finding.id}
          selectable
          onSelectionChange={setSelected}
          columnToggle
          empty="No findings match the current filters."
        />
      </section>
    </>
  )
}