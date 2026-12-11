import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { useScope } from '@/app/providers/ScopeProvider'
import { getPolicies, type SecurityPolicy, type PolicyRuleStatus } from '@/services/policyService'
import { SeverityBadge } from '@/components/ui/SeverityBadge'
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/States'
import { CheckCircle2, XCircle, Shield, FileCheck2, ArrowRight } from 'lucide-react'
import type { Severity } from '@/types'
import '@/components/ui/ui.css'

export default function PoliciesPage() {
  const { selectedAccountId } = useScope()
  const { data, isLoading, error } = useQuery({
    queryKey: ['security-policies', selectedAccountId],
    queryFn: () => getPolicies(selectedAccountId),
  })

  const [selectedPolicyId, setSelectedPolicyId] = useState<string | null>(null)

  if (isLoading) return <LoadingState />
  if (error || !data) return <ErrorState message={(error as Error)?.message ?? 'Failed to load security policies'} />

  const activePolicy = selectedPolicyId
    ? data.policies.find((p) => p.id === selectedPolicyId) ?? data.policies[0]
    : data.policies[0]

  return (
    <>
      <div className="page-head">
        <h1>Security Policies</h1>
        <p>Industry benchmark compliance, automated security controls, and governance baselines</p>
      </div>

      <div className="grid grid--metrics">
        <div className="card">
          <div className="label">Overall Policy Compliance</div>
          <div
            className="metric"
            style={{
              color:
                data.overallCompliancePercentage >= 80
                  ? 'var(--color-success)'
                  : data.overallCompliancePercentage >= 60
                  ? 'var(--severity-medium)'
                  : 'var(--severity-high)',
            }}
          >
            {data.overallCompliancePercentage}%
          </div>
          <div className="hint">Across all active policy controls</div>
        </div>

        <div className="card">
          <div className="label">Active Frameworks</div>
          <div className="metric">{data.totalPolicies}</div>
          <div className="hint">CIS, NIST, PCI-DSS & SOC 2 baselines</div>
        </div>

        <div className="card">
          <div className="label">Passing Controls</div>
          <div className="metric" style={{ color: 'var(--color-success)' }}>
            {data.passingControls}
          </div>
          <div className="hint">Compliant security configurations</div>
        </div>

        <div className="card">
          <div className="label">Failing Controls</div>
          <div
            className="metric"
            style={{ color: data.failingControls > 0 ? 'var(--severity-high)' : undefined }}
          >
            {data.failingControls}
          </div>
          <div className="hint">Action required to meet benchmark</div>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: '1.5rem', marginTop: '1.5rem' }}>
        {/* Left: Policy List */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <h2 style={{ fontSize: '1.1rem', margin: '0 0 0.5rem' }}>Security Frameworks</h2>
          {data.policies.map((policy) => {
            const isSelected = activePolicy?.id === policy.id
            return (
              <div
                key={policy.id}
                className="card"
                onClick={() => setSelectedPolicyId(policy.id)}
                style={{
                  cursor: 'pointer',
                  borderColor: isSelected ? 'var(--color-accent)' : undefined,
                  background: isSelected ? 'var(--color-surface-elevated)' : undefined,
                  transition: 'border-color 0.15s, background 0.15s',
                }}
              >
                <div className="row" style={{ justifyContent: 'space-between', marginBottom: 6 }}>
                  <span className="pill">{policy.category}</span>
                  <span
                    style={{
                      fontWeight: 700,
                      fontSize: '0.95rem',
                      color:
                        policy.compliancePercentage === 100
                          ? 'var(--color-success)'
                          : policy.compliancePercentage >= 70
                          ? 'var(--color-accent)'
                          : 'var(--severity-high)',
                    }}
                  >
                    {policy.compliancePercentage}%
                  </span>
                </div>
                <h3 style={{ margin: '0 0 6px', fontSize: '1rem' }}>{policy.name}</h3>
                <div style={{ fontSize: '0.8rem', color: 'var(--color-text-subtle)', marginBottom: 10 }}>
                  {policy.benchmarkReference}
                </div>
                {/* Progress bar */}
                <div
                  style={{
                    height: 6,
                    background: 'rgba(255, 255, 255, 0.08)',
                    borderRadius: 3,
                    overflow: 'hidden',
                  }}
                >
                  <div
                    style={{
                      height: '100%',
                      width: `${policy.compliancePercentage}%`,
                      background:
                        policy.compliancePercentage === 100
                          ? 'var(--color-success)'
                          : policy.compliancePercentage >= 70
                          ? 'var(--color-accent)'
                          : 'var(--severity-high)',
                    }}
                  />
                </div>
                <div className="row" style={{ justifyContent: 'space-between', marginTop: 8, fontSize: '0.78rem', color: 'var(--color-text-subtle)' }}>
                  <span>{policy.passingRules} passing</span>
                  <span>{policy.violatingRules} failing</span>
                </div>
              </div>
            )
          })}
        </div>

        {/* Right: Policy Controls Detail */}
        {activePolicy && (
          <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
            <div>
              <div className="row" style={{ justifyContent: 'space-between', marginBottom: 8 }}>
                <span className="mono hint">{activePolicy.id} · {activePolicy.category}</span>
                <span className="pill">{activePolicy.benchmarkReference}</span>
              </div>
              <h2 style={{ margin: '0 0 8px' }}>{activePolicy.name}</h2>
              <p style={{ color: 'var(--color-text-subtle)', margin: 0, lineHeight: 1.6 }}>
                {activePolicy.description}
              </p>
            </div>

            <div style={{ borderTop: '1px solid var(--color-border)', paddingTop: '1rem' }}>
              <h3 style={{ fontSize: '1rem', marginBottom: '1rem' }}>
                Mapped Policy Controls ({activePolicy.rules.length})
              </h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                {activePolicy.rules.map((rule) => (
                  <div
                    key={rule.ruleId}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '0.85rem 1rem',
                      background: 'rgba(255, 255, 255, 0.02)',
                      border: '1px solid var(--color-border)',
                      borderRadius: 6,
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
                      {rule.passing ? (
                        <CheckCircle2 size={18} color="var(--color-success)" style={{ flexShrink: 0 }} />
                      ) : (
                        <XCircle size={18} color="var(--severity-high)" style={{ flexShrink: 0 }} />
                      )}
                      <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          <span style={{ fontWeight: 600, fontSize: '0.92rem' }}>{rule.name}</span>
                          <span className="mono hint" style={{ fontSize: '0.75rem' }}>{rule.ruleId}</span>
                        </div>
                        <div style={{ fontSize: '0.8rem', color: 'var(--color-text-subtle)', marginTop: 2 }}>
                          Applies to: {rule.resourceType}
                        </div>
                      </div>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                      <SeverityBadge severity={rule.severity as Severity} />
                      {rule.passing ? (
                        <span style={{ fontSize: '0.82rem', color: 'var(--color-success)', fontWeight: 600 }}>
                          COMPLIANT
                        </span>
                      ) : (
                        <Link to="/findings" className="btn btn--sm" style={{ color: 'var(--severity-high)' }}>
                          {rule.violationCount} Violation{rule.violationCount > 1 ? 's' : ''} <ArrowRight size={13} />
                        </Link>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </section>
        )}
      </div>
    </>
  )
}
