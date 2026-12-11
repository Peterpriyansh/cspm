import { useEffect, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Cloud, Shield, AlertTriangle, CheckCircle2, Play, RefreshCw, Server, AlertCircle } from 'lucide-react'

import { type CloudAccount } from '@/services/accountService'
import { getAssets } from '@/services/assetService'
import {
  getAwsConnection,
  getScanHistoryList,
  runFullAwsScan,
  type ScanHistoryRecord,
  type AwsConnectionInfo
} from '@/services/scanService'
import { request } from '@/services/http'

import { useToast } from '@/components/ui/Toast'
import { ErrorState, LoadingState } from '@/components/ui/States'
import { useScope } from '@/app/providers/ScopeProvider'
import '@/components/ui/ui.css'

export default function ScansPage() {
  const toast = useToast()
  const queryClient = useQueryClient()
  const { accounts, activeAccount, selectedAccountId, selectAccount, invalidateAccountData } = useScope()

  const [selectedResource, setSelectedResource] = useState<number | null>(null)
  const [selectedRegion, setSelectedRegion] = useState(activeAccount?.region || 'us-east-1')
  const [fullScanning, setFullScanning] = useState(false)
  const [resourceScanning, setResourceScanning] = useState(false)

  const effectiveAccountId = selectedAccountId ?? (accounts[0]?.id ? String(accounts[0].id) : '')

  useEffect(() => {
    setSelectedResource(null)
    if (activeAccount?.region) {
      setSelectedRegion(activeAccount.region)
    }
  }, [effectiveAccountId, activeAccount?.region])

  // 2. AWS Connection Info
  const {
    data: awsConnection,
    isLoading: connLoading,
    isFetching: connFetching,
    refetch: refetchConn,
  } = useQuery<AwsConnectionInfo>({
    queryKey: ['aws-connection', effectiveAccountId],
    queryFn: () => getAwsConnection(effectiveAccountId || undefined),
  })

  // 3. Full Account Scan History
  const {
    data: scanHistory,
    isLoading: historyLoading,
    refetch: refetchHistory,
  } = useQuery<ScanHistoryRecord[]>({
    queryKey: ['scan-history-list', effectiveAccountId],
    queryFn: () => getScanHistoryList(effectiveAccountId || null),
  })

  // 4. Resources
  const { data: resources } = useQuery({
    queryKey: ['scan-resources', effectiveAccountId],
    queryFn: () => getAssets(effectiveAccountId),
    enabled: !!effectiveAccountId,
  })

  // Run Full AWS Scan
  async function handleFullAwsScan() {
    setFullScanning(true)
    try {
      const result = await runFullAwsScan(selectedRegion, effectiveAccountId || undefined)
      toast(
        `AWS Scan ${result.status}! Scanned ${result.resourcesScanned} resources, found ${result.findingsCount} security findings.`
      )
      await refetchHistory()
      await refetchConn()
      invalidateAccountData()
      queryClient.invalidateQueries({ queryKey: ['accounts'] })
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Full AWS scan failed')
      await refetchHistory()
      await refetchConn()
      queryClient.invalidateQueries({ queryKey: ['accounts'] })
    } finally {
      setFullScanning(false)
    }
  }

  // Run Single Resource Scan
  async function handleSingleResourceScan() {
    if (selectedResource === null) {
      toast('Please select a resource first.')
      return
    }

    setResourceScanning(true)
    try {
      await request(`/api/security-scan/resources/${selectedResource}`, undefined, {
        method: 'POST'
      })
      toast('Resource scan completed. Checked rules and updated findings.')
      await refetchHistory()
      invalidateAccountData()
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Resource scan failed')
    } finally {
      setResourceScanning(false)
    }
  }

  if (connLoading || historyLoading) {
    return <LoadingState />
  }

  return (
    <>
      <div className="page-head">
        <h1>Cloud Scans</h1>
        <p>Live AWS Resource Discovery, Multi-Rule Security Scanner & Audit Trail</p>
      </div>

      {/* LIVE AWS CONNECTION STATUS CARD */}
      <section className="card" style={{ marginBottom: 16 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div style={{
              padding: 10,
              borderRadius: 8,
              background: awsConnection?.connected ? 'rgba(16, 185, 129, 0.12)' : 'rgba(239, 68, 68, 0.12)',
              color: awsConnection?.connected ? '#10b981' : '#ef4444'
            }}>
              {awsConnection?.connected ? <Shield size={22} /> : <AlertTriangle size={22} />}
            </div>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <strong>AWS Caller Identity:</strong>
                {awsConnection?.connected ? (
                  <span className="pill" style={{ background: 'rgba(16, 185, 129, 0.15)', color: '#10b981', border: '1px solid rgba(16, 185, 129, 0.3)' }}>
                    ● CONNECTED
                  </span>
                ) : (
                  <span className="pill" style={{ background: 'rgba(239, 68, 68, 0.15)', color: '#ef4444' }}>
                    ● {awsConnection?.errorCategory || awsConnection?.status || 'DISCONNECTED'}
                  </span>
                )}
                <span className="hint" style={{ fontSize: '0.85rem' }}>
                  Profile: <strong className="mono">{awsConnection?.profileName || 'default-chain'}</strong> · Region:{' '}
                  <strong className="mono">{awsConnection?.region || selectedRegion}</strong>
                </span>
              </div>
              <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginTop: 4 }}>
                {awsConnection?.connected ? (
                  <>
                    Account ID: <strong className="mono">{awsConnection.accountId}</strong> · Identity:{' '}
                    <span className="mono">{awsConnection.identityName || awsConnection.arn}</span>
                    {awsConnection.verifiedAt && (
                      <> · Verified: {new Date(awsConnection.verifiedAt).toLocaleString()}</>
                    )}
                  </>
                ) : (
                  <span style={{ color: '#f87171' }}>{awsConnection?.message || 'No AWS connection active. Connect an AWS account on the Cloud Accounts page.'}</span>
                )}
              </div>
            </div>
          </div>
          <button className="btn btn--sm" onClick={() => refetchConn()} disabled={connFetching} title="Refresh AWS connection">
            <RefreshCw size={14} className={connFetching ? 'spin' : ''} /> {connFetching ? 'Verifying…' : 'Check Connection'}
          </button>
        </div>
      </section>

      {/* SCAN CONTROLS GRID */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 16, marginBottom: 16 }}>
        {/* Full AWS Account Scanner Card */}
        <section className="card">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
            <Cloud size={18} style={{ color: 'var(--accent)' }} />
            <h2 style={{ fontSize: '1.05rem', margin: 0 }}>Full AWS Cloud Scan</h2>
          </div>
          <p className="hint" style={{ fontSize: '0.85rem', marginBottom: 16 }}>
            Discovers real live EC2 instances, Security Groups, S3 buckets, IAM user MFA posture, EBS volumes, and CloudTrail status. Reads live configuration and evaluates all deterministic security rules.
          </p>

          {accounts.length > 1 && (
            <div style={{ marginBottom: 10 }}>
              <label style={{ display: 'block', fontSize: 12, marginBottom: 4 }}>Target AWS Account</label>
              <select
                value={effectiveAccountId}
                onChange={(e) => selectAccount(e.target.value)}
                style={{ width: '100%', padding: '8px 12px', borderRadius: 6, background: 'var(--panel)', border: '1px solid var(--border)', color: 'inherit' }}
              >
                {accounts.map(acc => (
                  <option key={acc.id} value={String(acc.id)}>{acc.accountName} ({acc.accountIdentifier})</option>
                ))}
              </select>
            </div>
          )}

          <div className="row" style={{ gap: 8 }}>
            <select
              aria-label="Scan Region"
              value={selectedRegion}
              disabled={fullScanning}
              onChange={(e) => setSelectedRegion(e.target.value)}
              style={{ flex: 1, padding: '8px 12px', borderRadius: 6, background: 'var(--panel)', border: '1px solid var(--border)' }}
            >
              <option value="us-east-1">us-east-1 (N. Virginia)</option>
              <option value="us-east-2">us-east-2 (Ohio)</option>
              <option value="us-west-1">us-west-1 (N. California)</option>
              <option value="us-west-2">us-west-2 (Oregon)</option>
              <option value="eu-west-1">eu-west-1 (Ireland)</option>
              <option value="ap-south-1">ap-south-1 (Mumbai)</option>
            </select>

            <button
              className="btn btn--primary"
              disabled={fullScanning}
              onClick={handleFullAwsScan}
              style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 150, justifyContent: 'center' }}
            >
              <Play size={15} />
              {fullScanning ? 'Scanning Live AWS…' : 'Trigger Full Scan'}
            </button>
          </div>
          <div className="hint" style={{ fontSize: 11, color: '#10b981', marginTop: 8, display: 'flex', alignItems: 'center', gap: 5 }}>
            <CheckCircle2 size={12} color="#10b981" />
            Live AWS scanning enabled: Evaluates EC2, S3, IAM, EBS, RDS, and CloudTrail against CIS baselines.
          </div>
        </section>

        {/* Targeted Single Resource Scan Card */}
        <section className="card">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
            <Server size={18} style={{ color: 'var(--accent)' }} />
            <h2 style={{ fontSize: '1.05rem', margin: 0 }}>Targeted Resource Scan</h2>
          </div>
          <p className="hint" style={{ fontSize: '0.85rem', marginBottom: 16 }}>
            Run an on-demand security check on a specific discovered cloud resource (EC2 instance, S3 bucket, or IAM user) against security rules.
          </p>

          <div className="row" style={{ gap: 8 }}>
            <select
              aria-label="Select Cloud Resource"
              value={selectedResource ?? ''}
              disabled={resourceScanning || !resources?.length}
              onChange={(e) => setSelectedResource(e.target.value ? Number(e.target.value) : null)}
              style={{ flex: 1, padding: '8px 12px', borderRadius: 6, background: 'var(--panel)', border: '1px solid var(--border)' }}
            >
              <option value="">
                {resources?.length ? '-- Select Cloud Resource --' : 'No assets scanned yet'}
              </option>
              {resources?.map((r: any) => (
                <option key={r.id} value={r.id}>
                  [{r.service || r.resourceType}] {r.name || r.resourceName || r.resourceId}
                </option>
              ))}
            </select>

            <button
              className="btn"
              disabled={resourceScanning || selectedResource === null}
              onClick={handleSingleResourceScan}
              style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 130, justifyContent: 'center' }}
            >
              <RefreshCw size={14} className={resourceScanning ? 'spin' : ''} />
              {resourceScanning ? 'Scanning…' : 'Scan Asset'}
            </button>
          </div>
        </section>
      </div>

      {/* FULL SCAN AUDIT LOG HISTORY TABLE */}
      <section className="card">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
          <h2 style={{ fontSize: '1.1rem', margin: 0 }}>Scan History & Audit Trail</h2>
          <span className="hint">{scanHistory?.length || 0} scan record(s)</span>
        </div>

        {!scanHistory || scanHistory.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '32px 16px', color: 'var(--text-muted)' }}>
            <p>No live AWS scans have been recorded yet.</p>
            <p className="hint">Run a full AWS scan using the controls above to populate this audit trail.</p>
          </div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Scan ID</th>
                  <th>AWS Account</th>
                  <th>Scope / Region</th>
                  <th>Resources Scanned</th>
                  <th>Coverage & Services</th>
                  <th>Findings</th>
                  <th>Status</th>
                  <th>Timestamp</th>
                  <th>Notices / Remediation</th>
                </tr>
              </thead>
              <tbody>
                {scanHistory.map((h) => {
                  const isCompleted = h.status === 'COMPLETED'
                  const isPartial = h.status === 'PARTIAL_FAILURE'

                  let coverage: any = null
                  if (h.coverageDetails) {
                    try {
                      coverage = JSON.parse(h.coverageDetails)
                    } catch {
                      // ignore parse errors
                    }
                  }

                  return (
                    <tr key={h.id}>
                      <td className="mono" style={{ fontWeight: 600 }}>#{h.id}</td>
                      <td className="mono">{h.cloudAccount?.accountIdentifier || 'Current AWS'}</td>
                      <td><span className="pill">{h.scanScope}</span></td>
                      <td><strong>{h.resourcesScanned}</strong> discovered</td>
                      <td>
                        {coverage ? (
                          <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.8rem' }}>
                              <span style={{ fontWeight: 600, color: '#38bdf8' }}>{coverage.rulesEvaluated || 12} Rules</span>
                              <span style={{ color: '#64748b' }}>•</span>
                              <span style={{ color: '#94a3b8' }}>{coverage.durationMs ? `${coverage.durationMs}ms` : 'fast'}</span>
                            </div>
                            <div style={{ fontSize: '0.75rem', color: '#64748b' }}>
                              {Array.isArray(coverage.servicesScanned)
                                ? coverage.servicesScanned.slice(0, 4).join(', ')
                                : 'Multi-Service'}
                            </div>
                            {coverage.permissionDenials > 0 && (
                              <span style={{ fontSize: '0.7rem', color: '#f59e0b', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                                ⚠️ Incomplete: {coverage.permissionDenials} IAM AccessDenied
                              </span>
                            )}
                          </div>
                        ) : (
                          <span className="hint" style={{ fontSize: '0.8rem' }}>Standard Scope</span>
                        )}
                      </td>
                      <td>
                        <span style={{
                          color: h.findingsCount > 0 ? 'var(--severity-high)' : 'var(--text-muted)',
                          fontWeight: h.findingsCount > 0 ? 600 : 400
                        }}>
                          {h.findingsCount} finding(s)
                        </span>
                      </td>
                      <td>
                        <span className="pill" style={{
                          background: isCompleted ? 'rgba(16, 185, 129, 0.12)' : isPartial ? 'rgba(245, 158, 11, 0.12)' : 'rgba(239, 68, 68, 0.12)',
                          color: isCompleted ? '#10b981' : isPartial ? '#f59e0b' : '#ef4444',
                          border: `1px solid ${isCompleted ? 'rgba(16, 185, 129, 0.3)' : isPartial ? 'rgba(245, 158, 11, 0.3)' : 'rgba(239, 68, 68, 0.3)'}`,
                          fontSize: '0.75rem'
                        }}>
                          {h.status}
                        </span>
                      </td>
                      <td className="hint" style={{ fontSize: '0.85rem' }}>
                        {new Date(h.scannedAt).toLocaleString()}
                      </td>
                      <td>
                        {h.errorSummary ? (
                          <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                            <span style={{ fontSize: 11, color: '#f59e0b', fontWeight: 600 }} title={h.errorSummary}>
                              {h.errorSummary.length > 35 ? h.errorSummary.substring(0, 32) + '…' : h.errorSummary}
                            </span>
                            <span style={{ fontSize: 10, color: '#94a3b8' }}>
                              Grant missing IAM read permissions and re-scan.
                            </span>
                          </div>
                        ) : (
                          <span className="hint" style={{ fontSize: 11, color: '#10b981' }}>Full Coverage</span>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  )
}
