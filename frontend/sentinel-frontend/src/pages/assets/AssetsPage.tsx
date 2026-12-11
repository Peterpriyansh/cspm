import { plural } from '@/utils/text'
import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useScope } from '@/app/providers/ScopeProvider'
import { getAssets } from '@/services/assetService'
import { DataTable } from '@/components/tables/DataTable'
import { Drawer } from '@/components/ui/Drawer'
import { SeverityBadge } from '@/components/ui/SeverityBadge'
import { ErrorState, LoadingState } from '@/components/ui/States'
import type { Asset } from '@/types'
import { SEVERITY_ORDER, sevRank } from '@/utils/severity'
import '@/components/ui/ui.css'

export default function AssetsPage() {
  const { selectedAccountId } = useScope()
  const [q, setQ] = useState('')
  const [service, setService] = useState('ALL')
  const [region, setRegion] = useState('ALL')
  const [risk, setRisk] = useState('ALL')
  const [selected, setSelected] = useState<Asset | null>(null)

  const {
    data,
    isLoading: assetsLoading,
    error: assetsError,
  } = useQuery({
    queryKey: ['assets', selectedAccountId],
    queryFn: () => getAssets(selectedAccountId),
  })

  const isLoading = assetsLoading
  const error = assetsError

  const uniq = (k: 'service' | 'region') =>
    [...new Set((data ?? []).map((a) => a[k]))].sort()

  const rows = useMemo(
    () =>
      (data ?? []).filter(
        (a) =>
          (service === 'ALL' || a.service === service) &&
          (region === 'ALL' || a.region === region) &&
          (risk === 'ALL' || a.risk === risk) &&
          `${a.name} ${a.resourceId} ${a.account}`
            .toLowerCase()
            .includes(q.toLowerCase())
      ),
    [data, q, service, region, risk]
  )

  if (isLoading) return <LoadingState />

  if (error) {
    return <ErrorState message={(error as Error).message} />
  }

  const sel = (
    label: string,
    v: string,
    set: (x: string) => void,
    opts: string[]
  ) => (
    <select
      aria-label={`${label} filter`}
      value={v}
      onChange={(e) => set(e.target.value)}
    >
      <option value="ALL">All {plural(label)}</option>
      {opts.map((o) => (
        <option key={o}>{o}</option>
      ))}
    </select>
  )

  return (
    <>
      <div className="page-head">
        <h1>Assets</h1>
        <p>
          What cloud resources do I have? · {rows.length} resources
        </p>
      </div>

      <div className="toolbar">
        <input
          type="search"
          placeholder="Search name, resource ID, account…"
          aria-label="Search assets"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />

        {sel('Service', service, setService, uniq('service'))}
        {sel('Region', region, setRegion, uniq('region'))}
        {sel('Risk', risk, setRisk, SEVERITY_ORDER)}
      </div>

      <section className="card">
        <DataTable<Asset>
          columnToggle
          empty="No assets match the current filters."
          rows={rows}
          rowKey={(a) => a.id}
          columns={[
            {
              key: 'name',
              header: 'Resource',
              render: (a) => (
                <button
                  className="link-btn"
                  onClick={() => setSelected(a)}
                >
                  {a.name}
                </button>
              ),
            },
            { key: 'service', header: 'Service' },
            { key: 'region', header: 'Region' },
            { key: 'account', header: 'Account' },
            { key: 'environment', header: 'Environment' },
            {
              key: 'risk',
              header: 'Risk',
              sort: (a) => sevRank(a.risk),
              render: (a) => <SeverityBadge severity={a.risk} />,
            },
            {
              key: 'status',
              header: 'Status',
              render: (a) => (
                <span className="pill">
                  {a.status.replace('_', ' ')}
                </span>
              ),
            },
            { key: 'lastSeen', header: 'Last seen' },
          ]}
        />
      </section>

      <Drawer
        open={!!selected}
        title={selected?.name ?? ''}
        onClose={() => setSelected(null)}
      >
        {selected && (
          <dl className="kv">
            <dt>Resource ID</dt>
            <dd className="mono">{selected.resourceId}</dd>

            <dt>Service</dt>
            <dd>{selected.service}</dd>

            <dt>Account</dt>
            <dd>{selected.account}</dd>

            <dt>Region</dt>
            <dd>{selected.region}</dd>

            <dt>Environment</dt>
            <dd>{selected.environment}</dd>

            <dt>Risk</dt>
            <dd>
              <SeverityBadge severity={selected.risk} />
            </dd>

            <dt>Last seen</dt>
            <dd>{selected.lastSeen}</dd>
          </dl>
        )}
      </Drawer>
    </>
  )
}