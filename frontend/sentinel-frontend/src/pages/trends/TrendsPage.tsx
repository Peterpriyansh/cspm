import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { useScope } from '@/app/providers/ScopeProvider'
import { getTrends } from '@/services/dashboardService'
import { RangeTabs } from '@/components/ui/RangeTabs'
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/States'
import '@/components/ui/ui.css'

export default function TrendsPage() {
  const { selectedAccountId } = useScope()
  const { data, isLoading, error } = useQuery({
    queryKey: ['trends', selectedAccountId],
    queryFn: () => getTrends(selectedAccountId),
  })
  const [days, setDays] = useState(30)

  if (isLoading) return <LoadingState />
  if (error) return <ErrorState message={(error as Error)?.message ?? 'Failed to load security trends'} />

  if (!data || data.length === 0) {
    return (
      <>
        <div className="page-head">
          <h1>Security Trends</h1>
          <p>Real-time security posture tracking over time</p>
        </div>
        <EmptyState
          title="No scan history recorded yet"
          message="Connect your AWS cloud account and execute a security scan to begin establishing posture score trends."
        />
        <div style={{ marginTop: '1.5rem', textAlign: 'center' }}>
          <Link to="/scans" className="btn btn--primary">
            Go to Scans
          </Link>
        </div>
      </>
    )
  }

  const v = data.slice(-days)
  const firstPoint = v[0] || data[0]
  const lastPoint = v[v.length - 1] || data[data.length - 1]
  const scoreDiff = lastPoint.score - firstPoint.score
  const totalResolved = v.reduce((n, p) => n + p.resolved, 0)

  return (
    <>
      <div className="page-head">
        <h1>Security Trends</h1>
        <p>Real-time security posture tracking over time</p>
      </div>

      <div className="grid grid--metrics">
        <div className="card">
          <div className="label">Posture Score Change</div>
          <div className="metric">
            {scoreDiff >= 0 ? '+' : ''}{scoreDiff}
          </div>
          <div className="hint">over last {days} days</div>
        </div>

        <div className="card">
          <div className="label">Resolved Findings</div>
          <div className="metric">{totalResolved}</div>
          <div className="hint">remediated security risks</div>
        </div>

        <div className="card">
          <div className="label">Open Findings Now</div>
          <div className="metric">{lastPoint.findings}</div>
          <div className="hint">current active posture exposure</div>
        </div>
      </div>

      <section className="card">
        <div className="row" style={{ justifyContent: 'space-between', marginBottom: 12 }}>
          <h2 style={{ margin: 0 }}>Posture Score, Open Findings, and Resolved Issues</h2>
          <RangeTabs days={days} onChange={setDays} />
        </div>
        <div style={{ height: 320 }}>
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={v}>
              <CartesianGrid stroke="var(--color-border)" vertical={false} />
              <XAxis dataKey="date" stroke="var(--color-text-subtle)" fontSize={11} />
              <YAxis stroke="var(--color-text-subtle)" fontSize={11} domain={[0, 100]} />
              <Tooltip
                contentStyle={{
                  background: 'var(--color-surface-elevated)',
                  border: '1px solid var(--color-border-strong)',
                  borderRadius: 6,
                }}
              />
              <Legend />
              <Line
                dataKey="score"
                name="Posture Score (%)"
                stroke="var(--color-accent)"
                dot={false}
                strokeWidth={2}
              />
              <Line
                dataKey="findings"
                name="Open Findings"
                stroke="var(--severity-high)"
                dot={false}
                strokeWidth={2}
              />
              <Line
                dataKey="resolved"
                name="Resolved"
                stroke="var(--color-success)"
                dot={false}
                strokeWidth={2}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </section>
    </>
  )
}
