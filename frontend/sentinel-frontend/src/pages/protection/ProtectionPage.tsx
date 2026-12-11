import { useMemo, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { Zap, ShieldCheck } from 'lucide-react'
import { useScope } from '@/app/providers/ScopeProvider'
import { getProtection } from '@/services/protectionService'
import { Bars } from '@/components/charts/Bars'
import { DataTable, type Column } from '@/components/tables/DataTable'
import { SeverityBadge } from '@/components/ui/SeverityBadge'
import { Tabs } from '@/components/ui/Tabs'
import { ErrorState, LoadingState } from '@/components/ui/States'
import type { ProtectionRow } from '@/types'
import { SEVERITY_ORDER, sevRank } from '@/utils/severity'
import { plural } from '@/utils/text'
import '@/components/ui/ui.css'

const columns: Column<ProtectionRow>[] = [
  { key: 'resource', header: 'Resource', render: (r) => <span className="mono">{r.resource}</span> },
  { key: 'category', header: 'Category' },
  { key: 'issue', header: 'Issue' },
  {
    key: 'severity',
    header: 'Severity',
    sort: (r) => sevRank(r.severity),
    render: (r) => <SeverityBadge severity={r.severity} />
  },
  { key: 'account', header: 'Account' },
  { key: 'region', header: 'Region' },
]

export default function ProtectionPage() {
  const { pathname } = useLocation()
  const { scope, selectedAccountId } = useScope()
  const { data, isLoading, error } = useQuery({
    queryKey: ['protection', pathname, selectedAccountId, scope],
    queryFn: () => getProtection(pathname, scope, selectedAccountId)
  })
  const [tab, setTab] = useState('All')
  const [q, setQ] = useState('')
  const [sev, setSev] = useState('ALL')

  const rows = useMemo(() => {
    return (data?.rows ?? [])
      .filter(
        (r) =>
          (tab === 'All' || r.category === tab) &&
          (sev === 'ALL' || r.severity === sev) &&
          `${r.resource} ${r.issue} ${r.account}`.toLowerCase().includes(q.toLowerCase())
      )
      .sort((a, b) => sevRank(a.severity) - sevRank(b.severity))
  }, [data, tab, sev, q])

  if (isLoading) return <LoadingState />
  if (error) return <ErrorState message={(error as Error).message} />
  if (!data) return <div className="page-head"><h1>Section Not Found</h1></div>

  const cats = ['All', ...new Set(data.rows.map((r) => r.category))]
  const top = [...data.rows]
    .filter((r) => r.severity !== 'INFO')
    .sort((a, b) => sevRank(a.severity) - sevRank(b.severity))
    .slice(0, 3)

  return (
    <>
      <div className="page-head">
        <h1>{data.title}</h1>
        <p>{data.question}</p>
      </div>

      {pathname === '/application-security' && (
        <section className="card" style={{ marginBottom: 20, border: '1px solid rgba(79, 140, 255, 0.3)', background: 'linear-gradient(180deg, rgba(79, 140, 255, 0.08) 0%, rgba(10, 14, 19, 0.6) 100%)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 12 }}>
            <Zap size={20} color="#e0a030" />
            <h2 style={{ fontSize: 16, margin: 0, color: '#ffffff' }}>Cost-Free Open-Source Stack Alternatives (AWS WAF & API Gateway)</h2>
          </div>
          <p style={{ fontSize: 13, color: '#94a3b8', margin: '0 0 16px 0', lineHeight: 1.5 }}>
            AWS WAF and API Gateway incur ongoing per-rule and per-million request fees. The open-source and free alternatives below provide identical reverse proxy, rate limiting, and OWASP Top 10 web attack mitigation without cloud vendor costs:
          </p>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 14 }}>
            <div style={{ background: 'rgba(255,255,255,0.03)', padding: '14px 16px', borderRadius: 8, border: '1px solid rgba(255,255,255,0.08)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                <span style={{ fontWeight: 700, color: '#38bdf8', fontSize: 14 }}>BunkerWeb (Next-Gen WAF)</span>
                <span className="pill" style={{ background: 'rgba(56, 189, 248, 0.15)', color: '#38bdf8', fontSize: 11 }}>100% Free / Docker</span>
              </div>
              <p style={{ fontSize: 12, color: '#94a3b8', margin: '0 0 8px 0' }}>
                All-in-one NGINX-based WAF with automatic Let's Encrypt SSL, ModSecurity + OWASP CRS v4, bot JS challenges, and web admin GUI.
              </p>
              <div style={{ background: '#05070a', padding: '6px 10px', borderRadius: 6, fontFamily: 'monospace', fontSize: 11, color: '#4ade80' }}>
                docker run -p 80:80 -p 443:443 bunkerity/bunkerweb
              </div>
            </div>

            <div style={{ background: 'rgba(255,255,255,0.03)', padding: '14px 16px', borderRadius: 8, border: '1px solid rgba(255,255,255,0.08)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                <span style={{ fontWeight: 700, color: '#c4b5fd', fontSize: 14 }}>Kong OSS + OWASP Coraza</span>
                <span className="pill" style={{ background: 'rgba(139, 92, 246, 0.15)', color: '#c4b5fd', fontSize: 11 }}>Enterprise API GW</span>
              </div>
              <p style={{ fontSize: 12, color: '#94a3b8', margin: '0 0 8px 0' }}>
                Cloud-native API gateway with free rate limiting, JWT token verification, dynamic route proxying, and OWASP Coraza WAF engine.
              </p>
              <div style={{ fontSize: 12, color: '#a78bfa' }}>
                ✓ API Gateway + Microservice Routing + OWASP CRS v4
              </div>
            </div>

            <div style={{ background: 'rgba(255,255,255,0.03)', padding: '14px 16px', borderRadius: 8, border: '1px solid rgba(255,255,255,0.08)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                <span style={{ fontWeight: 700, color: '#f59e0b', fontSize: 14 }}>Cloudflare Free Tier</span>
                <span className="pill" style={{ background: 'rgba(245, 158, 11, 0.15)', color: '#f59e0b', fontSize: 11 }}>Zero Infrastructure</span>
              </div>
              <p style={{ fontSize: 12, color: '#94a3b8', margin: '0 0 8px 0' }}>
                Instant edge reverse proxy, unmetered DDoS mitigation, automatic SSL termination, and rate-limiting rules without running servers.
              </p>
              <div style={{ fontSize: 12, color: '#fbbf24' }}>
                ✓ 5-Minute DNS Onboarding • $0 / Month
              </div>
            </div>
          </div>
        </section>
      )}

      {pathname === '/logging' && (
        <section className="card" style={{ marginBottom: 20, border: '1px solid rgba(52, 178, 123, 0.3)', background: 'linear-gradient(180deg, rgba(52, 178, 123, 0.08) 0%, rgba(10, 14, 19, 0.6) 100%)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 12 }}>
            <ShieldCheck size={20} color="#34b27b" />
            <h2 style={{ fontSize: 16, margin: 0, color: '#ffffff' }}>Cost-Free CloudTrail & Security Log Monitoring Architecture</h2>
          </div>
          <p style={{ fontSize: 13, color: '#94a3b8', margin: '0 0 14px 0', lineHeight: 1.5 }}>
            <strong>AWS CloudTrail Pro-Tip:</strong> The first copy of management events is <strong>100% Free</strong> in every AWS account (90-day event history). Pair it with the open-source SIEM solutions below for real-time intrusion alerts without paying for CloudWatch log ingestion:
          </p>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 14 }}>
            <div style={{ background: 'rgba(255,255,255,0.03)', padding: '12px 14px', borderRadius: 8, border: '1px solid rgba(255,255,255,0.08)' }}>
              <div style={{ fontWeight: 700, color: '#4ade80', fontSize: 13, marginBottom: 4 }}>Wazuh (Open Source SIEM / XDR)</div>
              <p style={{ fontSize: 12, color: '#94a3b8', margin: 0 }}>
                Includes official free AWS module to ingest CloudTrail events, alerting on Root logins, security group ingress changes, and CIS violations.
              </p>
            </div>
            <div style={{ background: 'rgba(255,255,255,0.03)', padding: '12px 14px', borderRadius: 8, border: '1px solid rgba(255,255,255,0.08)' }}>
              <div style={{ fontWeight: 700, color: '#38bdf8', fontSize: 13, marginBottom: 4 }}>Falco (CNCF Cloud Runtime Security)</div>
              <p style={{ fontSize: 12, color: '#94a3b8', margin: 0 }}>
                eBPF-powered real-time security events engine with CloudTrail audit log stream integration and webhook alerting.
              </p>
            </div>
          </div>
        </section>
      )}

      <div className="grid grid--metrics">
        {data.metrics.map((m) => (
          <div className="card" key={m.label}>
            <div className="label">{m.label}</div>
            <div className="metric">{m.value}</div>
            {m.hint && <div className="hint">{m.hint}</div>}
          </div>
        ))}
      </div>

      {data.chart && data.chart.length > 0 && (
        <div className="grid grid--2">
          <section className="card">
            <h2>{data.chartTitle}</h2>
            <Bars data={data.chart} />
          </section>
          <section className="card">
            <h2>Needs attention first</h2>
            {top.length === 0 ? (
              <p className="hint">No elevated findings in this scope. All evaluated checks are passing or compliant.</p>
            ) : (
              <ul className="plain">
                {top.map((r) => (
                  <li key={r.resource + r.issue}>
                    <SeverityBadge severity={r.severity} />
                    <div style={{ marginTop: 6 }}>{r.issue}</div>
                    <div className="hint mono">{r.resource}</div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}

      {data.rows.length > 0 && (
        <>
          <Tabs
            tabs={cats.map((c) => ({
              id: c,
              label: c === 'All' ? `All (${data.rows.length})` : `${c} (${data.rows.filter((r) => r.category === c).length})`
            }))}
            value={tab}
            onChange={setTab}
          />
          <div className="toolbar">
            <input
              type="search"
              aria-label="Search findings"
              placeholder="Search resource, issue, account…"
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
            <select
              aria-label="Severity filter"
              value={sev}
              onChange={(e) => setSev(e.target.value)}
            >
              <option value="ALL">All {plural('Severity')}</option>
              {SEVERITY_ORDER.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </div>
          <section className="card">
            <DataTable
              columns={columns}
              rows={rows}
              rowKey={(r) => r.resource + r.issue}
              columnToggle
              empty="No findings match the current filters."
            />
          </section>
        </>
      )}

      {data.rows.length === 0 && !data.title.includes('Scope Notice') && (
        <section className="card" style={{ padding: '36px 20px', textAlign: 'center' }}>
          <p className="hint" style={{ fontSize: 'var(--text-md)' }}>
            No open security violations detected for this domain. All evaluated resources pass baseline posture checks.
          </p>
        </section>
      )}
    </>
  )
}
