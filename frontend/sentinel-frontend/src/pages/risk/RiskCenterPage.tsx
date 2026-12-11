import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { useScope } from '@/app/providers/ScopeProvider'
import { getRiskOverview, type HighRiskAsset, type RiskFactor } from '@/services/riskService'
import { SeverityBadge } from '@/components/ui/SeverityBadge'
import { DataTable, type Column } from '@/components/tables/DataTable'
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/States'
import { AlertTriangle, ShieldCheck, Flame, ArrowRight, ExternalLink } from 'lucide-react'
import type { Severity } from '@/types'
import '@/components/ui/ui.css'

export default function RiskCenterPage() {
  const { selectedAccountId } = useScope()
  const { data, isLoading, error } = useQuery({
    queryKey: ['risk-overview', selectedAccountId],
    queryFn: () => getRiskOverview(selectedAccountId),
  })

  const [activeTab, setActiveTab] = useState<'FACTORS' | 'ASSETS'>('FACTORS')

  if (isLoading) return <LoadingState />
  if (error || !data) return <ErrorState message={(error as Error)?.message ?? 'Failed to load risk center data'} />

  const assetColumns: Column<HighRiskAsset>[] = [
    {
      key: 'riskLevel',
      header: 'Risk Level',
      render: (a) => <SeverityBadge severity={a.riskLevel as Severity} />,
    },
    {
      key: 'resourceName',
      header: 'Resource',
      render: (a) => (
        <div>
          <div style={{ fontWeight: 600 }}>{a.resourceName}</div>
          <div className="mono hint" style={{ fontSize: '0.8rem' }}>{a.resourceId}</div>
        </div>
      ),
    },
    {
      key: 'resourceType',
      header: 'Type',
      render: (a) => <span className="pill">{a.resourceType}</span>,
    },
    {
      key: 'region',
      header: 'Region',
    },
    {
      key: 'openFindingsCount',
      header: 'Findings',
      render: (a) => <span className="mono" style={{ fontWeight: 700 }}>{a.openFindingsCount}</span>,
    },
    {
      key: 'topFindingTitle',
      header: 'Top Issue',
      render: (a) => <span className="hint">{a.topFindingTitle}</span>,
    },
    {
      key: 'id',
      header: 'Action',
      render: () => (
        <Link to="/findings" className="btn btn--sm">
          View Findings
        </Link>
      ),
    },
  ]

  const riskColor =
    data.riskLevel === 'CRITICAL'
      ? 'var(--severity-critical)'
      : data.riskLevel === 'HIGH'
      ? 'var(--severity-high)'
      : data.riskLevel === 'MEDIUM'
      ? 'var(--severity-medium)'
      : 'var(--color-success)'

  return (
    <>
      <div className="page-head">
        <h1>Risk Center</h1>
        <p>Attack surface exposure, critical security vectors, and asset blast-radius analysis</p>
      </div>

      <div className="grid grid--metrics">
        <div className="card">
          <div className="label">Overall Risk Score</div>
          <div className="metric" style={{ color: riskColor }}>
            {data.overallRiskScore}
            <span style={{ fontSize: '1rem', color: 'var(--color-text-subtle)' }}> / 100</span>
          </div>
          <div className="hint">Risk Level: <strong style={{ color: riskColor }}>{data.riskLevel}</strong></div>
        </div>

        <div className="card">
          <div className="label">Exposed Cloud Assets</div>
          <div className="metric" style={{ color: data.exposedAssetsCount > 0 ? 'var(--severity-high)' : undefined }}>
            {data.exposedAssetsCount}
          </div>
          <div className="hint">Public S3 or open ports (0.0.0.0/0)</div>
        </div>

        <div className="card">
          <div className="label">Critical & High Findings</div>
          <div className="metric">
            {data.criticalFindingsCount + data.highFindingsCount}
          </div>
          <div className="hint">{data.criticalFindingsCount} Critical, {data.highFindingsCount} High</div>
        </div>

        <div className="card">
          <div className="label">Remediation Opportunity</div>
          <div className="metric" style={{ color: 'var(--color-success)' }}>
            -{data.potentialScoreImprovement} pts
          </div>
          <div className="hint">Projected risk reduction via remediation</div>
        </div>
      </div>

      {data.totalResources === 0 ? (
        <EmptyState
          title="No cloud resources connected yet"
          message="Add and verify an AWS account to evaluate your security risk exposure."
        />
      ) : (
        <>
          <div className="row" style={{ gap: '1rem', marginBottom: '1.25rem' }}>
            <button
              className={`btn ${activeTab === 'FACTORS' ? 'btn--primary' : ''}`}
              onClick={() => setActiveTab('FACTORS')}
            >
              <Flame size={16} /> Top Risk Factors ({data.topRiskFactors.length})
            </button>
            <button
              className={`btn ${activeTab === 'ASSETS' ? 'btn--primary' : ''}`}
              onClick={() => setActiveTab('ASSETS')}
            >
              <AlertTriangle size={16} /> Highest-Risk Cloud Assets ({data.highRiskAssets.length})
            </button>
          </div>

          {activeTab === 'FACTORS' && (
            <div>
              {data.topRiskFactors.length === 0 ? (
                <div className="card" style={{ padding: '2rem', textAlign: 'center' }}>
                  <ShieldCheck size={36} color="var(--color-success)" style={{ margin: '0 auto 1rem' }} />
                  <h3>No Active Risk Factors Detected</h3>
                  <p className="hint">All evaluated security rules are currently passing across your connected assets.</p>
                </div>
              ) : (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(360px, 1fr))', gap: '1rem' }}>
                  {data.topRiskFactors.map((factor) => (
                    <div className="card" key={factor.id} style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
                      <div>
                        <div className="row" style={{ justifyContent: 'space-between', marginBottom: '0.5rem' }}>
                          <SeverityBadge severity={factor.severity as Severity} />
                          <span className="mono hint">{factor.id}</span>
                        </div>
                        <h3 style={{ margin: '0 0 0.5rem', fontSize: '1.05rem' }}>{factor.title}</h3>
                        <p className="hint" style={{ fontSize: '0.88rem', marginBottom: '0.75rem' }}>
                          Category: <strong>{factor.category}</strong> · Affects <strong>{factor.affectedAssets}</strong> resource{factor.affectedAssets > 1 ? 's' : ''}
                        </p>
                        <div style={{ background: 'rgba(255, 255, 255, 0.03)', padding: '0.75rem', borderRadius: 6, fontSize: '0.85rem' }}>
                          <span style={{ fontWeight: 600, display: 'block', marginBottom: 4 }}>Recommended Action:</span>
                          <span style={{ color: 'var(--color-text-subtle)' }}>{factor.recommendation}</span>
                        </div>
                      </div>

                      <div className="row" style={{ justifyContent: 'space-between', marginTop: '1rem', paddingTop: '0.75rem', borderTop: '1px solid var(--color-border)' }}>
                        <span style={{ fontSize: '0.85rem', color: 'var(--severity-high)' }}>
                          +{factor.riskPoints} risk points
                        </span>
                        <Link to="/remediation" className="btn btn--sm">
                          Remediate <ArrowRight size={14} />
                        </Link>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {activeTab === 'ASSETS' && (
            <section className="card">
              {data.highRiskAssets.length === 0 ? (
                <div style={{ padding: '2rem', textAlign: 'center' }}>
                  <ShieldCheck size={36} color="var(--color-success)" style={{ margin: '0 auto 1rem' }} />
                  <h3>Zero Vulnerable Assets</h3>
                  <p className="hint">No open findings or configuration violations associated with current cloud resources.</p>
                </div>
              ) : (
                <DataTable
                  columns={assetColumns}
                  rows={data.highRiskAssets}
                  rowKey={(a) => String(a.id)}
                />
              )}
            </section>
          )}
        </>
      )}
    </>
  )
}
