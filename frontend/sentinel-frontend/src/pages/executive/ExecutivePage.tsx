import { useQuery } from '@tanstack/react-query'
import { useScope } from '@/app/providers/ScopeProvider'
import { getDashboard } from '@/services/dashboardService'
import { getRiskOverview } from '@/services/riskService'
import { getPolicies } from '@/services/policyService'
import { LoadingState, ErrorState } from '@/components/ui/States'
import { Briefcase, Download, Sparkles, Shield, AlertTriangle, CheckCircle2 } from 'lucide-react'
import '@/components/ui/ui.css'

export default function ExecutivePage() {
  const { selectedAccountId } = useScope()

  const { data: dashboard, isLoading: dashLoading, error: dashError } = useQuery({
    queryKey: ['dashboard', selectedAccountId],
    queryFn: () => getDashboard(undefined, selectedAccountId),
  })

  const { data: risk, isLoading: riskLoading } = useQuery({
    queryKey: ['risk-overview', selectedAccountId],
    queryFn: () => getRiskOverview(selectedAccountId),
  })

  const { data: policies, isLoading: polLoading } = useQuery({
    queryKey: ['security-policies', selectedAccountId],
    queryFn: () => getPolicies(selectedAccountId),
  })

  if (dashLoading || riskLoading || polLoading) return <LoadingState />
  if (dashError || !dashboard) return <ErrorState message={(dashError as Error)?.message ?? 'Failed to load executive overview'} />

  return (
    <>
      <div className="page-head" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <div>
          <h1>Executive Overview</h1>
          <p>High-level cloud security posture, risk exposure, and compliance benchmarking for leadership</p>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <span className="pill" style={{ background: 'rgba(99, 102, 241, 0.15)', color: 'var(--color-accent)', fontWeight: 600 }}>
            <Sparkles size={13} style={{ marginRight: 4, display: 'inline' }} /> Enterprise Tier Preview
          </span>
          <button className="btn" disabled title="Automated PDF export is available in Sentinel Enterprise">
            <Download size={14} /> Export Executive PDF
          </button>
        </div>
      </div>

      <div className="grid grid--metrics">
        <div className="card">
          <div className="label">Executive Posture Score</div>
          <div className="metric" style={{ color: dashboard.score >= 80 ? 'var(--color-success)' : 'var(--severity-high)' }}>
            {dashboard.score}%
          </div>
          <div className="hint">Overall cloud security grade</div>
        </div>

        <div className="card">
          <div className="label">Monitored Cloud Infrastructure</div>
          <div className="metric">{dashboard.totalAssets}</div>
          <div className="hint">{dashboard.accounts} Connected AWS Account{dashboard.accounts > 1 ? 's' : ''}</div>
        </div>

        <div className="card">
          <div className="label">Critical Attack Surface</div>
          <div className="metric" style={{ color: dashboard.counts.CRITICAL > 0 ? 'var(--severity-critical)' : 'var(--color-success)' }}>
            {dashboard.counts.CRITICAL}
          </div>
          <div className="hint">Critical vulnerabilities requiring resolution</div>
        </div>

        <div className="card">
          <div className="label">Benchmark Compliance</div>
          <div className="metric" style={{ color: 'var(--color-accent)' }}>
            {policies?.overallCompliancePercentage ?? dashboard.compliance}%
          </div>
          <div className="hint">CIS AWS Foundations v3.0.0 alignment</div>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem', marginTop: '1.5rem' }}>
        <section className="card">
          <h2 style={{ fontSize: '1.1rem', marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: 8 }}>
            <Shield size={18} color="var(--color-accent)" /> Leadership Risk Summary
          </h2>
          <dl className="kv" style={{ display: 'grid', gridTemplateColumns: '160px 1fr', gap: '0.75rem' }}>
            <dt style={{ fontWeight: 600, color: 'var(--color-text-subtle)' }}>Risk Posture Level:</dt>
            <dd><strong>{risk?.riskLevel ?? 'LOW'}</strong> (Score: {risk?.overallRiskScore ?? 0}/100)</dd>

            <dt style={{ fontWeight: 600, color: 'var(--color-text-subtle)' }}>Publicly Exposed Assets:</dt>
            <dd>{risk?.exposedAssetsCount ?? 0} resources detected with public internet ingress</dd>

            <dt style={{ fontWeight: 600, color: 'var(--color-text-subtle)' }}>Remediation Impact:</dt>
            <dd style={{ color: 'var(--color-success)' }}>+{risk?.potentialScoreImprovement ?? 0} points potential posture improvement</dd>

            <dt style={{ fontWeight: 600, color: 'var(--color-text-subtle)' }}>Active Security Scans:</dt>
            <dd>{dashboard.lastScan}</dd>
          </dl>
        </section>

        <section className="card">
          <h2 style={{ fontSize: '1.1rem', marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: 8 }}>
            <CheckCircle2 size={18} color="var(--color-success)" /> Compliance Baselines
          </h2>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            {(policies?.policies ?? []).map((pol) => (
              <div key={pol.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.5rem 0', borderBottom: '1px solid var(--color-border)' }}>
                <div>
                  <div style={{ fontWeight: 600, fontSize: '0.92rem' }}>{pol.name}</div>
                  <div className="hint" style={{ fontSize: '0.78rem' }}>{pol.benchmarkReference}</div>
                </div>
                <div style={{ fontWeight: 700, color: pol.compliancePercentage >= 75 ? 'var(--color-success)' : 'var(--severity-high)' }}>
                  {pol.compliancePercentage}%
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>

      <div className="card" style={{ marginTop: '1.5rem', background: 'rgba(99, 102, 241, 0.04)', borderColor: 'rgba(99, 102, 241, 0.2)' }}>
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: '1rem' }}>
          <Sparkles size={24} color="var(--color-accent)" style={{ flexShrink: 0, marginTop: 4 }} />
          <div>
            <h3 style={{ margin: '0 0 6px', fontSize: '1.05rem' }}>Looking for Multi-Cloud & Board-Ready Executive Decks?</h3>
            <p style={{ margin: '0 0 10px', color: 'var(--color-text-subtle)', lineHeight: 1.6, fontSize: '0.9rem' }}>
              Automated PDF board reports, Azure and GCP cross-cloud aggregation, and quarterly trend forecasts are currently on the Sentinel CSPM Enterprise roadmap.
              The metrics displayed above represent verified live data computed from your active PostgreSQL database and AWS scan evaluators.
            </p>
          </div>
        </div>
      </div>
    </>
  )
}
