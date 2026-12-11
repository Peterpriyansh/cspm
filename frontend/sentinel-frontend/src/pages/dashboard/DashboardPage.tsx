import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useScope } from '@/app/providers/ScopeProvider'
import { getDashboard } from '@/services/dashboardService'
import { MiniChart } from '@/components/charts/MiniChart'
import { DataTable, type Column } from '@/components/tables/DataTable'
import { Alert } from '@/components/ui/Alert'
import { RangeTabs } from '@/components/ui/RangeTabs'
import { SeverityBadge } from '@/components/ui/SeverityBadge'
import { Tabs } from '@/components/ui/Tabs'
import { Tooltip } from '@/components/ui/Tooltip'
import { ErrorState, LoadingState } from '@/components/ui/States'
import type { Scan, Severity, TopAsset } from '@/types'
import { sevRank } from '@/utils/severity'
import '@/components/ui/ui.css'

const SEVS: Severity[] = [
  'CRITICAL',
  'HIGH',
  'MEDIUM',
  'LOW',
]

const VIEWS = [
  { id: 'Technical', label: 'Technical' },
  { id: 'Executive', label: 'Executive' },
] as const

const assetCols: Column<TopAsset>[] = [
  {
    key: 'name',
    header: 'Resource',
    render: (a) => (
      <span className="mono">{a.name}</span>
    ),
  },
  {
    key: 'service',
    header: 'Service',
  },
  {
    key: 'account',
    header: 'Account',
  },
  {
    key: 'region',
    header: 'Region',
  },
  {
    key: 'risk',
    header: 'Severity',
    sort: (a) => sevRank(a.risk),
    render: (a) => (
      <SeverityBadge severity={a.risk} />
    ),
  },
  {
    key: 'riskScore',
    header: 'Risk',
  },
  {
    key: 'findingCount',
    header: 'Findings',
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
]

const Stat = ({
  label,
  value,
  sub,
}: {
  label: React.ReactNode
  value: React.ReactNode
  sub?: string
}) => (
  <div className="card">
    <div className="label">{label}</div>
    <div className="metric">{value}</div>
    {sub && <div className="hint">{sub}</div>}
  </div>
)

export default function DashboardPage() {
  const { scope, selectedAccountId } = useScope()

  const {
    data,
    isLoading,
    error,
  } = useQuery({
    queryKey: ['dashboard', selectedAccountId, scope],
    queryFn: () => getDashboard(scope, selectedAccountId),
  })

  const [view, setView] = useState<
    'Technical' | 'Executive'
  >('Technical')

  const [days, setDays] = useState(30)

  if (isLoading) {
    return <LoadingState />
  }

  if (error || !data) {
    return (
      <ErrorState
        message={
          (error as Error)?.message ??
          'Unable to load dashboard data'
        }
      />
    )
  }

  const t = (data.trend ?? []).slice(-days)

  const weakest = [...(data.categories ?? [])]
    .sort((a, b) => a.score - b.score)
    .slice(0, 3)

  const scoreLabel = (
    <Tooltip text="Calculated from the findings currently stored in the CSPM backend.">
      Posture score ⓘ
    </Tooltip>
  )

  return (
    <>
      <div className="page-head">
        <div
          className="row"
          style={{
            justifyContent: 'space-between',
          }}
        >
          <div>
            <h1>
              {view === 'Technical'
                ? 'Security Posture'
                : 'Executive Summary'}
            </h1>

            <p>
              What is my current security posture ·{' '}
              {scope.environment} ·{' '}
              {scope.account === 'All'
                ? 'all accounts'
                : scope.account}
            </p>
          </div>

          <Tabs
            tabs={[...VIEWS]}
            value={view}
            onChange={setView}
          />
        </div>
      </div>

      <Alert>
        Live CSPM data from the backend. Security
        posture is calculated from your cloud resources
        and findings.
      </Alert>

      {view === 'Executive' ? (
        <>
          <Alert variant="warning">
            <strong>
              {data.counts?.CRITICAL ?? 0} critical findings
              require attention.
            </strong>{' '}
            Review the highest-severity findings and
            address exposed cloud resources.
          </Alert>

          <div className="grid grid--metrics">
            <Stat
              label={scoreLabel}
              value={
                <>
                  {data.score}
                  <small> / 100</small>
                </>
              }
              sub={`Based on ${data.openFindings} open findings across ${data.totalAssets} assets`}
            />

            <Stat
              label="Compliance (mapped controls)"
              value={`${data.compliance}%`}
              sub="Configuration coverage, not certification"
            />

            <Stat
              label="Cloud coverage"
              value={`${data.accounts} of ${data.accounts}`}
              sub="accounts monitored"
            />

            <Stat
              label="Resolved findings"
              value={data.resolvedFindings}
            />
          </div>

          <div
            className="row"
            style={{
              justifyContent: 'flex-end',
              marginBottom: 8,
            }}
          >
            <RangeTabs
              days={days}
              onChange={setDays}
            />
          </div>

          <div className="grid grid--charts">
            <MiniChart
              title="Security improvement trend"
              data={t}
              dataKey="score"
              color="var(--color-accent)"
              domain={[50, 100]}
            />

            <MiniChart
              title="Risk trend"
              data={t}
              dataKey="risk"
              color="var(--severity-high)"
            />
          </div>

          <div className="grid grid--charts">
            <section className="card">
              <h2>Top risk areas</h2>

              <ul className="plain">
                {weakest.map((c) => (
                  <li key={c.name}>
                    {c.name}

                    <strong
                      style={{
                        float: 'right',
                      }}
                    >
                      {c.score}/100
                    </strong>
                  </li>
                ))}
              </ul>
            </section>

            <section className="card">
              <h2>Key actions</h2>

              <ul className="plain">
                {(data.actions ?? []).map((a) => (
                  <li key={a}>{a}</li>
                ))}
              </ul>
            </section>
          </div>
        </>
      ) : (
        <>
          <div className="grid grid--metrics">
            <Stat
              label={scoreLabel}
              value={
                <>
                  {data.score}
                  <small> / 100</small>
                </>
              }
              sub={`Based on ${data.openFindings} open findings across ${data.totalAssets} assets`}
            />

            <Stat
              label="Total assets"
              value={data.totalAssets}
            />

            <Stat
              label="Protected assets"
              value={
                <>
                  {data.protectedAssets}
                  <small> / {data.totalAssets}</small>
                </>
              }
            />

            <Stat
              label="Open findings"
              value={data.openFindings}
            />

            <Stat
              label="Resolved findings"
              value={data.resolvedFindings}
            />

            <Stat
              label="Cloud accounts"
              value={data.accounts}
              sub="Connected cloud accounts"
            />

            <Stat
              label="Last scan"
              value={data.lastScan}
              sub="Scan information from CSPM backend"
            />
          </div>

          <div className="grid grid--metrics">
            {SEVS.map((s) => (
              <div className="card" key={s}>
                <SeverityBadge severity={s} />

                <div
                  className="metric"
                  style={{
                    marginTop: 8,
                  }}
                >
                  {data.counts?.[s] ?? 0}
                </div>

                <div className="hint">
                  open findings
                </div>
              </div>
            ))}
          </div>

          <div
            className="row"
            style={{
              justifyContent: 'flex-end',
              marginBottom: 8,
            }}
          >
            <RangeTabs
              days={days}
              onChange={setDays}
            />
          </div>

          <div className="grid grid--charts">
            <MiniChart
              title="Security posture trend"
              data={t}
              dataKey="score"
              color="var(--color-accent)"
              domain={[50, 100]}
            />

            <MiniChart
              title="Risk trend"
              data={t}
              dataKey="risk"
              color="var(--severity-high)"
            />

            <MiniChart
              title="Open findings trend"
              data={t}
              dataKey="findings"
              color="var(--severity-medium)"
            />

            <MiniChart
              title="Resolved findings"
              data={t}
              dataKey="resolved"
              color="var(--color-success)"
            />
          </div>

          <div className="grid grid--charts">
            <MiniChart
              title="Compliance trend (mapped controls)"
              data={t}
              dataKey="compliance"
              color="var(--color-info)"
              domain={[50, 100]}
            />

            <section className="card">
              <h2>Security posture by category</h2>

              <div
                style={{
                  display: 'grid',
                  gap: 10,
                }}
              >
                {(data.categories ?? []).map((c) => (
                  <div key={c.name}>
                    <div
                      className="row"
                      style={{
                        justifyContent:
                          'space-between',
                      }}
                    >
                      <span>{c.name}</span>
                      <strong>{c.score}</strong>
                    </div>

                    <div
                      className="progress"
                      role="progressbar"
                      aria-label={c.name}
                      aria-valuenow={c.score}
                    >
                      <div
                        style={{
                          width: `${c.score}%`,
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>

          <section
            className="card"
            style={{
              marginBottom: 16,
            }}
          >
            <h2>Top risky assets</h2>

            <DataTable
              columns={assetCols}
              rows={data.topAssets ?? []}
              rowKey={(a) => a.id}
              pageSize={5}
              empty="No assets in this scope."
            />
          </section>

          <section
            className="card"
            style={{
              marginBottom: 16,
            }}
          >
            <h2>Priority findings</h2>

            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Severity</th>
                    <th>Finding</th>
                    <th>Resource</th>
                    <th>Account</th>
                    <th>Region</th>
                  </tr>
                </thead>

                <tbody>
                  {(data.criticalFindings ?? []).map((f) => (
                    <tr key={f.id}>
                      <td>
                        <SeverityBadge
                          severity={f.severity}
                        />
                      </td>

                      <td>{f.title}</td>

                      <td className="mono">
                        {f.resource}
                      </td>

                      <td>{f.account}</td>

                      <td>{f.region}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <div className="grid grid--3">
            <section className="card">
              <h2>Recent activity</h2>

              <ul className="plain">
                {(data.activity ?? []).map((a) => (
                  <li key={a.text}>
                    <span className="hint">
                      {a.time}
                    </span>

                    <br />

                    {a.text}
                  </li>
                ))}
              </ul>
            </section>

            <section className="card">
              <h2>Recent scans</h2>

              <ul className="plain">
                {(data.recentScans ?? []).map(
                  (s: Scan) => (
                    <li key={s.id}>
                      <span className="mono">
                        {s.id}
                      </span>{' '}
                      · {s.type}{' '}
                      <span className="pill">
                        {s.status}
                      </span>

                      <div className="hint">
                        {s.resources} resources ·{' '}
                        {s.findings} findings
                      </div>
                    </li>
                  )
                )}
              </ul>
            </section>

            <section className="card">
              <h2>Recommended actions</h2>

              <ul className="plain">
                {(data.actions ?? []).map((a) => (
                  <li key={a}>{a}</li>
                ))}
              </ul>
            </section>
          </div>
        </>
      )}
    </>
  )
}