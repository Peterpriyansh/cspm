import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { useScope } from '@/app/providers/ScopeProvider'
import { getNotifications, type NotificationItem } from '@/services/notificationService'
import { SeverityBadge } from '@/components/ui/SeverityBadge'
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/States'
import { Bell, ArrowRight, ShieldCheck, AlertCircle } from 'lucide-react'
import type { Severity } from '@/types'
import '@/components/ui/ui.css'

export default function AlertsPage() {
  const { selectedAccountId } = useScope()
  const { data, isLoading, error } = useQuery({
    queryKey: ['alerts', selectedAccountId],
    queryFn: () => getNotifications(selectedAccountId),
  })

  if (isLoading) return <LoadingState />
  if (error || !data) return <ErrorState message={(error as Error)?.message ?? 'Failed to load alerts'} />

  const critAlerts = data.filter((a) => a.severity === 'CRITICAL')
  const highAlerts = data.filter((a) => a.severity === 'HIGH')

  return (
    <>
      <div className="page-head">
        <h1>Active Security Alerts</h1>
        <p>Real-time notifications for critical configuration violations and scan anomalies</p>
      </div>

      <div className="grid grid--metrics">
        <div className="card">
          <div className="label">Total Active Alerts</div>
          <div className="metric">{data.length}</div>
          <div className="hint">Requiring operator attention</div>
        </div>
        <div className="card">
          <div className="label">Critical Alerts</div>
          <div className="metric" style={{ color: 'var(--severity-critical)' }}>
            {critAlerts.length}
          </div>
          <div className="hint">Immediate containment needed</div>
        </div>
        <div className="card">
          <div className="label">High Priority Alerts</div>
          <div className="metric" style={{ color: 'var(--severity-high)' }}>
            {highAlerts.length}
          </div>
          <div className="hint">Elevated security exposures</div>
        </div>
        <div className="card">
          <div className="label">Monitoring Status</div>
          <div className="metric" style={{ color: 'var(--color-success)', fontSize: '1.25rem' }}>
            OPERATIONAL
          </div>
          <div className="hint">Live event polling active</div>
        </div>
      </div>

      <section className="card" style={{ marginTop: '1.5rem' }}>
        {data.length === 0 ? (
          <div style={{ padding: '3rem 2rem', textAlign: 'center' }}>
            <ShieldCheck size={48} color="var(--color-success)" style={{ margin: '0 auto 1rem' }} />
            <h2>Zero Active Alerts</h2>
            <p className="hint" style={{ maxWidth: 480, margin: '0 auto' }}>
              All monitored cloud resources and scan operations are currently within normal baseline parameters.
              New critical findings or scan issues will appear here automatically.
            </p>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            {data.map((alert) => (
              <div
                key={alert.id}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '1rem 1.25rem',
                  background: 'rgba(255, 255, 255, 0.02)',
                  border: '1px solid var(--color-border)',
                  borderRadius: 6,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                  <SeverityBadge severity={alert.severity} />
                  <div>
                    <div style={{ fontWeight: 600, fontSize: '0.98rem' }}>{alert.title}</div>
                    <div className="hint" style={{ fontSize: '0.82rem', marginTop: 3 }}>
                      {alert.resource && <span>Resource: <strong className="mono">{alert.resource}</strong> · </span>}
                      {alert.ruleId && <span>Rule: <span className="mono">{alert.ruleId}</span> · </span>}
                      <span>Detected: {alert.time}</span>
                    </div>
                  </div>
                </div>

                <div>
                  <Link to={alert.to} className="btn btn--sm btn--primary">
                    Investigate <ArrowRight size={14} />
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </>
  )
}
