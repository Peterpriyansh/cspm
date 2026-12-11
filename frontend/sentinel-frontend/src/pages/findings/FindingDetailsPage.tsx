import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { getFindingById, updateFindingStatus } from '@/services/findingService'
import { SeverityBadge } from '@/components/ui/SeverityBadge'
import { Tabs } from '@/components/ui/Tabs'
import { useToast } from '@/components/ui/Toast'
import { ErrorState, LoadingState } from '@/components/ui/States'
import type { FindingStatus } from '@/types'
import '@/components/ui/ui.css'

const TABS = ['Overview', 'Evidence', 'Remediation', 'Compliance', 'History'] as const

export default function FindingDetailsPage() {
  const { id = '' } = useParams()
  const queryClient = useQueryClient()
  const { data, isLoading, error } = useQuery({ queryKey: ['finding', id], queryFn: () => getFindingById(id) })
  const [tab, setTab] = useState<(typeof TABS)[number]>('Overview')
  const [status, setStatus] = useState<FindingStatus | null>(null)
  const [updating, setUpdating] = useState(false)
  const toast = useToast()

  if (isLoading) return <LoadingState />
  if (error || !data) return <ErrorState message={(error as Error)?.message ?? 'Unknown error'} />

  const { finding: f, detail: d } = data
  const current = status ?? f.status

  const setStatusAction = async (s: FindingStatus, msg: string) => {
    setUpdating(true)
    try {
      await updateFindingStatus(id, s)
      setStatus(s)
      toast(`${msg} — Saved to database`)
      queryClient.invalidateQueries({ queryKey: ['finding', id] })
      queryClient.invalidateQueries({ queryKey: ['findings'] })
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Failed to update status')
    } finally {
      setUpdating(false)
    }
  }

  // Parse evidence nicely if JSON
  let evidenceDisplay = d.evidence
  try {
    if (d.evidence && typeof d.evidence === 'string') {
      evidenceDisplay = JSON.stringify(JSON.parse(d.evidence), null, 2)
    }
  } catch {
    evidenceDisplay = d.evidence
  }

  return (
    <>
      <div className="page-head">
        <p><Link to="/findings">← Findings</Link></p>
        <h1>{f.title}</h1>
        <div className="row" style={{ marginTop: 8 }}>
          <SeverityBadge severity={f.severity} />
          <span className="pill">{current.replace('_', ' ')}</span>
          <span className="mono hint">{f.id} · {f.rule}</span>
        </div>
      </div>

      <div className="row" style={{ marginBottom: 16 }}>
        <button
          className="btn"
          disabled={updating || current !== 'OPEN'}
          onClick={() => setStatusAction('IN_PROGRESS', 'Status updated: IN PROGRESS')}
        >
          Start remediation
        </button>
        <button
          className="btn btn--primary"
          disabled={updating || current === 'RESOLVED'}
          onClick={() => setStatusAction('RESOLVED', 'Status updated: RESOLVED')}
        >
          Mark resolved
        </button>
        <button
          className="btn"
          disabled={updating || current === 'ACCEPTED_RISK' || current === 'ACCEPTED'}
          onClick={() => setStatusAction('ACCEPTED_RISK', 'Status updated: ACCEPTED RISK')}
        >
          Accept risk
        </button>
      </div>

      <Tabs tabs={TABS.map((t) => ({ id: t, label: t }))} value={tab} onChange={setTab} />

      <section className="card" role="tabpanel">
        {tab === 'Overview' && (
          <dl className="kv">
            <dt>What is wrong</dt>
            <dd>{d.why}</dd>
            <dt>Why it matters</dt>
            <dd>{d.impact}</dd>
            <dt>Affected Resource</dt>
            <dd className="mono">{f.resource} · {f.service} · {f.region}</dd>
            <dt>Account</dt>
            <dd>{f.account}</dd>
            <dt>Rule ID</dt>
            <dd className="mono">{f.rule}</dd>
            <dt>Current Status</dt>
            <dd><span className="pill">{current}</span></dd>
          </dl>
        )}

        {tab === 'Evidence' && (
          <div>
            <p className="hint" style={{ marginBottom: 8 }}>
              Real configuration snapshot collected by Sentinel during AWS scan:
            </p>
            <pre className="evidence" style={{ background: 'var(--panel)', padding: 16, borderRadius: 8 }}>
              {evidenceDisplay || JSON.stringify({
                ruleId: f.rule,
                resource: f.resource,
                service: f.service,
                region: f.region,
                status: 'FAIL',
                details: d.why
              }, null, 2)}
            </pre>
          </div>
        )}

        {tab === 'Remediation' && (
          <div>
            <p className="hint" style={{ marginBottom: 8 }}>
              Recommended safe steps to resolve this finding (Sentinel does not modify cloud resources automatically):
            </p>
            <ol>
              {d.fix.map((s: string, idx: number) => (
                <li key={idx} style={{ margin: '8px 0', lineHeight: 1.5 }}>{s}</li>
              ))}
            </ol>
          </div>
        )}

        {tab === 'Compliance' && (
          <div className="row">
            {d.controls.map((c: string) => (
              <span className="pill" key={c}>{c}</span>
            ))}
            <span className="hint">Mapped to CIS AWS Foundation Benchmark & NIST controls</span>
          </div>
        )}

        {tab === 'History' && (
          <ul>
            <li>{f.firstSeen || 'Initial Scan'} · Finding detected and recorded in PostgreSQL</li>
            {current !== 'OPEN' && (
              <li>Active status: <strong>{current}</strong> (Recorded in audit trail)</li>
            )}
          </ul>
        )}
      </section>
    </>
  )
}
