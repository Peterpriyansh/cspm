import { useEffect, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useScope } from '@/app/providers/ScopeProvider'
import { getReports, generateReport, type ReportItem } from '@/services/reportService'
import { Modal } from '@/components/ui/Modal'
import { useToast } from '@/components/ui/Toast'
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/States'
import { downloadJson } from '@/utils/download'
import '@/components/ui/ui.css'

export default function ReportsPage() {
  const queryClient = useQueryClient()
  const { selectedAccountId } = useScope()
  const { data, isLoading, error } = useQuery({
    queryKey: ['reports', selectedAccountId],
    queryFn: () => getReports(selectedAccountId),
  })
  const [added, setAdded] = useState<ReportItem[]>([])
  const [patch, setPatch] = useState<Record<string, Partial<ReportItem>>>({})
  const [view, setView] = useState<ReportItem | null>(null)
  const [sched, setSched] = useState<ReportItem | null>(null)
  const [freq, setFreq] = useState('Weekly')
  const [type, setType] = useState('Security Posture')
  const [isGenerating, setIsGenerating] = useState(false)
  const toast = useToast()

  useEffect(() => {
    setAdded([])
    setPatch({})
    setView(null)
    setSched(null)
  }, [selectedAccountId])

  if (isLoading) return <LoadingState />
  if (error || !data) return <ErrorState message={(error as Error)?.message ?? 'Unknown error'} />

  const rows = [...added, ...data.reports].map((r) => ({ ...r, ...patch[r.id] }))

  const handleGenerate = async () => {
    setIsGenerating(true)
    try {
      const generated = await generateReport(type, selectedAccountId)
      setAdded((prev) => [generated, ...prev])
      toast(`${generated.id} generated successfully from latest scan findings`)
      queryClient.invalidateQueries({ queryKey: ['reports', selectedAccountId] })
    } catch (err) {
      toast(`Failed to generate report: ${(err as Error).message}`)
    } finally {
      setIsGenerating(false)
    }
  }

  return (
    <>
      <div className="page-head">
        <h1>Reports</h1>
        <p>Executive security summaries, compliance posture, and asset reports derived from live scan findings</p>
      </div>

      <div className="toolbar">
        <select
          aria-label="Report type"
          value={type}
          onChange={(e) => setType(e.target.value)}
        >
          {data.types.map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
        <button
          className="btn btn--primary"
          onClick={handleGenerate}
          disabled={isGenerating}
        >
          {isGenerating ? 'Generating...' : 'Generate report'}
        </button>
      </div>

      <section className="card">
        {rows.length === 0 ? (
          <EmptyState text="No reports generated yet. Run a scan or generate a report above." />
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Report</th>
                  <th>Type</th>
                  <th>Date</th>
                  <th>Environment</th>
                  <th>Security Score</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id}>
                    <td>
                      {r.name}
                      <div className="hint mono">{r.id}</div>
                    </td>
                    <td>{r.type}</td>
                    <td>{r.date}</td>
                    <td>{r.environment}</td>
                    <td>
                      <span
                        style={{
                          fontWeight: 600,
                          color: r.score >= 80 ? '#10b981' : r.score >= 60 ? '#f59e0b' : '#ef4444'
                        }}
                      >
                        {r.score} / 100
                      </span>
                    </td>
                    <td>
                      <span className="pill">{r.status}</span>
                    </td>
                    <td>
                      <div className="row">
                        <button className="btn" onClick={() => setView(r)}>
                          View
                        </button>
                        <button
                          className="btn"
                          disabled={r.status === 'GENERATING'}
                          onClick={() => {
                            downloadJson(`${r.id}.json`, {
                              id: r.id,
                              name: r.name,
                              type: r.type,
                              date: r.date,
                              environment: r.environment,
                              score: r.score,
                              status: r.status,
                              details: r.details,
                              exportedAt: new Date().toISOString()
                            })
                            toast(`${r.id} exported to JSON`)
                          }}
                        >
                          Export
                        </button>
                        <button className="btn" onClick={() => setSched(r)}>
                          Schedule
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* View Report Modal */}
      <Modal
        open={!!view}
        title={view?.name ?? ''}
        onClose={() => setView(null)}
        footer={
          <button className="btn" onClick={() => setView(null)}>
            Close
          </button>
        }
      >
        {view && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <dl className="kv" style={{ gridTemplateColumns: '120px 1fr' }}>
              <dt>Report ID</dt>
              <dd className="mono">{view.id}</dd>
              <dt>Category</dt>
              <dd>{view.type}</dd>
              <dt>Environment</dt>
              <dd>{view.environment}</dd>
              <dt>Posture Score</dt>
              <dd style={{ fontWeight: 600 }}>{view.score} / 100</dd>
              <dt>Generated Date</dt>
              <dd>{view.date}</dd>
            </dl>

            {view.details && (
              <div>
                <h4 style={{ margin: '12px 0 6px 0' }}>Report Findings & Metadata</h4>
                <pre
                  className="mono"
                  style={{
                    padding: 10,
                    background: 'rgba(0,0,0,0.3)',
                    borderRadius: 6,
                    fontSize: 12,
                    maxHeight: 180,
                    overflowY: 'auto'
                  }}
                >
                  {JSON.stringify(view.details, null, 2)}
                </pre>
              </div>
            )}
          </div>
        )}
      </Modal>

      {/* Schedule Modal */}
      <Modal
        open={!!sched}
        title={`Schedule ${sched?.name ?? ''}`}
        onClose={() => setSched(null)}
        footer={
          <>
            <button className="btn" onClick={() => setSched(null)}>
              Cancel
            </button>
            <button
              className="btn btn--primary"
              onClick={() => {
                if (sched) {
                  setPatch((p) => ({ ...p, [sched.id]: { status: 'SCHEDULED' } }))
                  toast(`${sched.id} scheduled for ${freq.toLowerCase()} delivery`)
                }
                setSched(null)
              }}
            >
              Save schedule
            </button>
          </>
        }
      >
        <label className="field">
          Frequency
          <select value={freq} onChange={(e) => setFreq(e.target.value)}>
            <option>Daily</option>
            <option>Weekly</option>
            <option>Monthly</option>
          </select>
        </label>
      </Modal>
    </>
  )
}
