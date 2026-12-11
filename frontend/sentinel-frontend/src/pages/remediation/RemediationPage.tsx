import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useScope } from '@/app/providers/ScopeProvider'
import { getTasks, getPreview, applyRemediation, type RemediationPreview, type RemediationExecutionResult } from '@/services/remediationService'
import { updateFindingStatus } from '@/services/findingService'
import { SeverityBadge } from '@/components/ui/SeverityBadge'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { Modal } from '@/components/ui/Modal'
import { Tabs } from '@/components/ui/Tabs'
import { useToast } from '@/components/ui/Toast'
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/States'
import { ShieldCheck, AlertTriangle, Terminal, CheckCircle2, XCircle, Wrench } from 'lucide-react'
import type { RemediationTask, TaskStatus } from '@/types'
import '@/components/ui/ui.css'

const TABS: TaskStatus[] = ['OPEN', 'IN_PROGRESS', 'RESOLVED', 'ACCEPTED', 'SUPPRESSED']
const label = (s: string) => s.replace('_', ' ')

export default function RemediationPage() {
  const queryClient = useQueryClient()
  const { selectedAccountId } = useScope()
  const { data, isLoading, error } = useQuery({
    queryKey: ['remediation', selectedAccountId],
    queryFn: () => getTasks(selectedAccountId),
  })
  const [tab, setTab] = useState<TaskStatus>('OPEN')
  const [confirm, setConfirm] = useState<{ t: RemediationTask; newStatus: TaskStatus; msg: string } | null>(null)

  // Preview & execution modal state
  const [activeTask, setActiveTask] = useState<RemediationTask | null>(null)
  const [preview, setPreview] = useState<RemediationPreview | null>(null)
  const [loadingPreview, setLoadingPreview] = useState(false)
  const [isExecuting, setIsExecuting] = useState(false)
  const [confirmedAuth, setConfirmedAuth] = useState(false)
  const [execResult, setExecResult] = useState<RemediationExecutionResult | null>(null)

  const toast = useToast()

  if (isLoading) return <LoadingState />
  if (error || !data) return <ErrorState message={(error as Error)?.message ?? 'Unknown error'} />

  const all = data.tasks
  const rows = all.filter((t) => t.status === tab)

  const handleOpenRemediation = async (t: RemediationTask) => {
    if (!t.findingId) {
      toast('Finding ID is missing for this task.')
      return
    }
    setActiveTask(t)
    setConfirmedAuth(false)
    setExecResult(null)
    setLoadingPreview(true)
    try {
      const p = await getPreview(t.findingId)
      setPreview(p)
    } catch (err) {
      toast(`Failed to load remediation preview: ${(err as Error).message}`)
      setActiveTask(null)
    } finally {
      setLoadingPreview(false)
    }
  }

  const handleExecuteRemediation = async () => {
    if (!activeTask?.findingId) return
    setIsExecuting(true)
    try {
      const result = await applyRemediation(activeTask.findingId)
      setExecResult(result)
      if (result.success && result.verified) {
        toast('Remediation applied and verified via live AWS rescan!')
      } else {
        toast(`Remediation outcome: ${result.message}`)
      }
      queryClient.invalidateQueries({ queryKey: ['remediation'] })
      queryClient.invalidateQueries({ queryKey: ['findings'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard'] })
    } catch (err) {
      toast(`Remediation failed: ${(err as Error).message}`)
    } finally {
      setIsExecuting(false)
    }
  }

  const handleUpdateStatus = async (t: RemediationTask, newStatus: TaskStatus, msg: string) => {
    if (!t.findingId) {
      toast(`Unable to update status for ${t.id}`)
      return
    }
    try {
      await updateFindingStatus(t.findingId, newStatus)
      toast(`${t.id}: ${msg}`)
      queryClient.invalidateQueries({ queryKey: ['remediation'] })
      queryClient.invalidateQueries({ queryKey: ['findings'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard'] })
    } catch (err) {
      toast(`Failed to update status: ${(err as Error).message}`)
    }
  }

  return (
    <>
      <div className="page-head">
        <h1>Remediation</h1>
        <p>Allowlisted fix execution, permission previews, explicit authorization, and rescan verification</p>
      </div>

      <Tabs
        tabs={TABS.map((t) => ({
          id: t,
          label: `${label(t)} (${all.filter((x) => x.status === t).length})`
        }))}
        value={tab}
        onChange={setTab}
      />

      <section className="card">
        {rows.length === 0 ? (
          <EmptyState text="No remediation tasks in this state." />
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Task</th>
                  <th>Finding</th>
                  <th>Severity</th>
                  <th>Due</th>
                  <th>Automated Fix</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((t) => (
                  <tr key={t.id}>
                    <td className="mono">{t.id}</td>
                    <td>
                      <div>{t.finding}</div>
                      <div className="hint mono">{t.resource}</div>
                    </td>
                    <td><SeverityBadge severity={t.severity} /></td>
                    <td>{t.due}</td>
                    <td>
                      {t.canAutomate ? (
                        <span className="pill" style={{ color: 'var(--color-primary)' }}>
                          <Wrench size={12} style={{ display: 'inline', marginRight: 4 }} />
                          Supported
                        </span>
                      ) : (
                        <span className="pill" style={{ opacity: 0.7 }}>Manual Only</span>
                      )}
                    </td>
                    <td>
                      <div className="row">
                        {t.status === 'OPEN' && (
                          <button
                            className="btn btn--primary"
                            onClick={() => handleOpenRemediation(t)}
                          >
                            {t.canAutomate ? 'Review & Fix' : 'Instructions'}
                          </button>
                        )}

                        {(t.status === 'OPEN' || t.status === 'IN_PROGRESS') && (
                          <>
                            <button
                              className="btn"
                              onClick={() => setConfirm({ t, newStatus: 'ACCEPTED', msg: 'Risk accepted' })}
                            >
                              Accept Risk
                            </button>
                            <button
                              className="btn"
                              onClick={() => setConfirm({ t, newStatus: 'SUPPRESSED', msg: 'Suppressed' })}
                            >
                              Suppress
                            </button>
                          </>
                        )}

                        {(t.status === 'RESOLVED' || t.status === 'ACCEPTED' || t.status === 'SUPPRESSED') && (
                          <button
                            className="btn"
                            onClick={() => handleUpdateStatus(t, 'OPEN', 'Task reopened')}
                          >
                            Reopen
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Remediation Preview & Execution Modal */}
      <Modal
        open={!!activeTask}
        title={preview?.canAutomate ? `Remediation Preview: ${preview?.actionType}` : `Manual Remediation Guidance`}
        onClose={() => { setActiveTask(null); setPreview(null); setExecResult(null) }}
        footer={
          execResult ? (
            <button className="btn btn--primary" onClick={() => { setActiveTask(null); setPreview(null); setExecResult(null) }}>
              Close
            </button>
          ) : preview?.canAutomate ? (
            <>
              <button className="btn" onClick={() => { setActiveTask(null); setPreview(null) }} disabled={isExecuting}>
                Cancel
              </button>
              <button
                className="btn btn--primary"
                onClick={handleExecuteRemediation}
                disabled={!confirmedAuth || isExecuting}
              >
                {isExecuting ? 'Applying & Verifying...' : 'Authorize & Execute Fix'}
              </button>
            </>
          ) : (
            <button className="btn btn--primary" onClick={() => { setActiveTask(null); setPreview(null) }}>
              Done
            </button>
          )
        }
      >
        {loadingPreview ? (
          <LoadingState />
        ) : preview ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            {execResult ? (
              <div
                className="card"
                style={{
                  border: execResult.success && execResult.verified ? '1px solid #10b981' : '1px solid #ef4444',
                  background: 'rgba(255,255,255,0.02)',
                  padding: 16
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
                  {execResult.success && execResult.verified ? (
                    <CheckCircle2 color="#10b981" size={24} />
                  ) : (
                    <XCircle color="#ef4444" size={24} />
                  )}
                  <h3 style={{ margin: 0 }}>
                    {execResult.success && execResult.verified
                      ? 'Remediation Succeeded & Verified'
                      : 'Remediation Outcome Pending'}
                  </h3>
                </div>
                <p style={{ margin: '6px 0' }}>{execResult.message}</p>
                <div className="hint mono" style={{ marginTop: 8 }}>
                  Role Used: {execResult.roleArnUsed} · Timestamp: {new Date(execResult.timestamp).toLocaleTimeString()}
                </div>
              </div>
            ) : (
              <>
                <div>
                  <h4 style={{ margin: '0 0 6px 0' }}>Risk & Observed AWS Evidence</h4>
                  <p style={{ margin: '0 0 8px 0', fontSize: 'var(--text-sm)', color: 'var(--color-text-secondary)' }}>
                    {preview.riskDescription}
                  </p>
                  {preview.awsEvidence && (
                    <pre
                      className="mono"
                      style={{
                        padding: 10,
                        background: 'rgba(0,0,0,0.3)',
                        borderRadius: 6,
                        fontSize: 12,
                        maxHeight: 120,
                        overflowY: 'auto'
                      }}
                    >
                      {preview.awsEvidence}
                    </pre>
                  )}
                </div>

                <div className="grid grid--2" style={{ gap: 12 }}>
                  <div className="card" style={{ padding: 12 }}>
                    <div className="label" style={{ fontSize: 11 }}>Proposed AWS Change</div>
                    <div style={{ fontWeight: 600, fontSize: 13, marginTop: 4 }}>{preview.proposedChange}</div>
                    <div className="hint" style={{ marginTop: 4 }}>Expected Result: {preview.expectedResult}</div>
                  </div>
                  <div className="card" style={{ padding: 12 }}>
                    <div className="label" style={{ fontSize: 11 }}>Availability & Access Impact</div>
                    <div style={{ fontSize: 13, marginTop: 4 }}>{preview.availabilityImpact}</div>
                    <div className="hint" style={{ marginTop: 4 }}>Permissions: {preview.requiredPermissions}</div>
                  </div>
                </div>

                <div className="card" style={{ padding: 12, background: 'rgba(255,255,255,0.02)' }}>
                  <dl className="kv" style={{ gridTemplateColumns: '130px 1fr', margin: 0 }}>
                    <dt>Target Account</dt>
                    <dd className="mono">{preview.accountIdentifier}</dd>
                    <dt>Target Resource</dt>
                    <dd className="mono">{preview.resourceName || preview.resourceId}</dd>
                    <dt>IAM Role To Assume</dt>
                    <dd className="mono" style={{ wordBreak: 'break-all' }}>{preview.roleArnToUse}</dd>
                  </dl>
                </div>

                {preview.canAutomate ? (
                  <label className="field toggle" style={{ alignItems: 'flex-start', marginTop: 4 }}>
                    <input
                      type="checkbox"
                      checked={confirmedAuth}
                      onChange={(e) => setConfirmedAuth(e.target.checked)}
                      disabled={isExecuting}
                    />
                    <span style={{ fontSize: 13 }}>
                      I authorize Sentinel to assume role <span className="mono">{preview.roleArnToUse}</span> to execute allowlisted action <span className="mono">{preview.actionType}</span> and automatically trigger a rescan to verify resolution.
                    </span>
                  </label>
                ) : (
                  <div>
                    <h4 style={{ margin: '0 0 6px 0' }}>Manual Remediation Steps</h4>
                    <p style={{ fontSize: 13, whiteSpace: 'pre-line', color: 'var(--color-text-secondary)' }}>
                      {preview.manualInstructions}
                    </p>
                  </div>
                )}
              </>
            )}
          </div>
        ) : null}
      </Modal>

      {/* Confirm Risk Acceptance / Suppression Dialog */}
      <ConfirmDialog
        open={!!confirm}
        title={`Confirm: ${confirm?.msg ?? ''}`}
        message={`Are you sure you want to change finding status to ${confirm?.newStatus}? This decision will be persisted to PostgreSQL and audited.`}
        confirmLabel="Confirm"
        onCancel={() => setConfirm(null)}
        onConfirm={() => {
          if (confirm) handleUpdateStatus(confirm.t, confirm.newStatus, confirm.msg)
          setConfirm(null)
        }}
      />
    </>
  )
}
