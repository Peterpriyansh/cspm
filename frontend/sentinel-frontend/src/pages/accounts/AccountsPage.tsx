import { useState, useEffect } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useScope } from '@/app/providers/ScopeProvider'
import {
  getAccounts,
  connectAccount,
  verifyAccount,
  disconnectAccount,
  getSetupGuidance,
  type CloudAccount,
} from '@/services/accountService'
import { getAwsConnection } from '@/services/scanService'
import { ErrorState, LoadingState } from '@/components/ui/States'
import { Modal } from '@/components/ui/Modal'
import { useToast } from '@/components/ui/Toast'
import {
  ShieldCheck,
  Plus,
  AlertTriangle,
  CheckCircle,
  RefreshCw,
  Terminal,
  Clock,
  Globe,
  UserCheck,
  XCircle,
  PowerOff,
} from 'lucide-react'
import '@/components/ui/ui.css'

const REGIONS = [
  { id: 'us-east-1', label: 'us-east-1 (N. Virginia)' },
  { id: 'us-east-2', label: 'us-east-2 (Ohio)' },
  { id: 'us-west-1', label: 'us-west-1 (N. California)' },
  { id: 'us-west-2', label: 'us-west-2 (Oregon)' },
  { id: 'eu-west-1', label: 'eu-west-1 (Ireland)' },
  { id: 'ap-south-1', label: 'ap-south-1 (Mumbai)' },
]

export default function AccountsPage() {
  const { scope, selectedAccountId, selectAccount, invalidateAccountData } = useScope()
  const queryClient = useQueryClient()
  const toast = useToast()

  const { data = [], isLoading, error } = useQuery({
    queryKey: ['accounts'],
    queryFn: () => getAccounts(scope),
  })

  const {
    data: awsIdentity,
    isLoading: awsLoading,
    isFetching: awsFetching,
    error: awsQueryError,
    refetch: refetchAws,
  } = useQuery({
    queryKey: ['aws-connection', selectedAccountId],
    queryFn: () => getAwsConnection(selectedAccountId ?? undefined),
  })

  const [isModalOpen, setIsModalOpen] = useState(false)
  const [activeTab, setActiveTab] = useState<'form' | 'guide'>('form')
  const [verifyingId, setVerifyingId] = useState<string | number | null>(null)
  const [disconnectTarget, setDisconnectTarget] = useState<CloudAccount | null>(null)
  const [disconnecting, setDisconnecting] = useState(false)
  const [bannerSuccessMsg, setBannerSuccessMsg] = useState<string | null>(null)

  // Form state (no AWS access keys or secret keys are ever collected in the browser)
  const [accountName, setAccountName] = useState('')
  const [accountIdentifier, setAccountIdentifier] = useState('')
  const [awsProfile, setAwsProfile] = useState('')
  const [roleArn, setRoleArn] = useState('')
  const [remediationRoleArn, setRemediationRoleArn] = useState('')
  const [region, setRegion] = useState('us-east-1')
  const [formError, setFormError] = useState<string | null>(null)

  const { data: guidance } = useQuery({
    queryKey: ['account-guidance'],
    queryFn: getSetupGuidance,
    enabled: isModalOpen,
  })

  // Initialize form defaults from backend configuration when modal opens
  useEffect(() => {
    if (isModalOpen) {
      if (!awsProfile && (awsIdentity?.profileName || guidance?.configuredProfile)) {
        const defaultProf = awsIdentity?.profileName || guidance?.configuredProfile || ''
        if (defaultProf && defaultProf !== 'default-chain') {
          setAwsProfile(defaultProf)
        }
      }
      if (awsIdentity?.region) {
        setRegion(awsIdentity.region)
      } else if (guidance?.configuredRegion) {
        setRegion(guidance.configuredRegion)
      }
    }
  }, [isModalOpen, awsIdentity, guidance, awsProfile])

  const connectMutation = useMutation({
    mutationFn: connectAccount,
    onSuccess: (newAcc) => {
      queryClient.invalidateQueries({ queryKey: ['accounts'] })
      queryClient.invalidateQueries({ queryKey: ['aws-connection'] })
      selectAccount(newAcc.id)
      invalidateAccountData()
      setIsModalOpen(false)
      setAccountName('')
      setAccountIdentifier('')
      setRoleArn('')
      setRemediationRoleArn('')
      setFormError(null)
      setBannerSuccessMsg(
        `AWS Account ${newAcc.accountIdentifier} connected via profile '${newAcc.awsProfile || 'default-chain'}' (${newAcc.status}) and set as active account.`
      )
      toast(`AWS Account ${newAcc.accountIdentifier} connected (${newAcc.status})`)
    },
    onError: (err: any) => {
      setFormError(err.message || 'Failed to verify and connect AWS account')
    },
  })

  const handleConnectSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    setFormError(null)

    const trimmedId = accountIdentifier.trim()
    if (trimmedId && !/^\d{12}$/.test(trimmedId)) {
      setFormError('AWS Account ID must be blank (auto-detected via STS) or a valid 12-digit number.')
      return
    }

    connectMutation.mutate({
      accountName: accountName.trim() || undefined,
      accountIdentifier: trimmedId || undefined,
      region,
      awsProfile: awsProfile.trim() || undefined,
      roleArn: roleArn.trim() || undefined,
      remediationRoleArn: remediationRoleArn.trim() || undefined,
      externalId: guidance?.externalId,
    })
  }

  const handleVerify = async (id: string | number) => {
    setVerifyingId(id)
    setBannerSuccessMsg(null)
    try {
      const res = await verifyAccount(id)
      queryClient.invalidateQueries({ queryKey: ['accounts'] })
      queryClient.invalidateQueries({ queryKey: ['aws-connection'] })
      if (res.status === 'CONNECTED') {
        selectAccount(res.id)
        invalidateAccountData()
        setBannerSuccessMsg(`STS identity re-verified for AWS Account ${res.accountIdentifier}.`)
        toast(`Verified ${res.accountIdentifier}: CONNECTED`)
      } else {
        toast(`Verification failed for ${res.accountIdentifier}: ${res.lastError || res.status}`)
      }
    } catch (err: any) {
      toast(`Verification error: ${err.message}`)
    } finally {
      setVerifyingId(null)
    }
  }

  const handleReverifyGlobalSts = async () => {
    setBannerSuccessMsg(null)
    const res = await refetchAws()
    if (res.data?.connected) {
      setBannerSuccessMsg(
        `STS verified for AWS Account ${res.data.accountId} via profile '${res.data.profileName || 'default-chain'}'.`
      )
      toast('AWS STS caller identity verified.')
    } else if (res.data?.message) {
      toast(`STS check failed: ${res.data.message}`)
    }
  }

  const handleConfirmDisconnect = async () => {
    if (!disconnectTarget) return
    setDisconnecting(true)
    setBannerSuccessMsg(null)
    try {
      const updated = await disconnectAccount(disconnectTarget.id)
      queryClient.invalidateQueries({ queryKey: ['accounts'] })
      queryClient.invalidateQueries({ queryKey: ['aws-connection'] })
      invalidateAccountData()
      toast(`AWS Account ${updated.accountIdentifier} disconnected. Historical scan data preserved.`)
      setBannerSuccessMsg(
        `AWS Account ${updated.accountIdentifier} is now DISCONNECTED. Historical assets, findings, and scan history remain preserved.`
      )
      setDisconnectTarget(null)
    } catch (err: any) {
      toast(`Error disconnecting: ${err.message}`)
    } finally {
      setDisconnecting(false)
    }
  }

  if (isLoading) return <LoadingState />
  if (error) return <ErrorState message={(error as Error)?.message ?? 'Failed to load cloud accounts'} />

  const statusColors = (status?: string) => {
    const s = (status || '').toUpperCase()
    if (s === 'CONNECTED') {
      return {
        bg: 'rgba(34, 197, 94, 0.14)',
        text: '#4ade80',
        border: 'rgba(34, 197, 94, 0.4)',
      }
    }
    if (s === 'DISCONNECTED') {
      return {
        bg: 'rgba(148, 163, 184, 0.14)',
        text: '#cbd5e1',
        border: 'rgba(148, 163, 184, 0.35)',
      }
    }
    return {
      bg: 'rgba(239, 68, 68, 0.14)',
      text: '#f87171',
      border: 'rgba(239, 68, 68, 0.4)',
    }
  }

  return (
    <>
      <div className="page-head" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1>Cloud Accounts</h1>
          <p>AWS CLI Profile Integration, IAM Role Trust & Live STS Verification</p>
        </div>
        <button
          className="btn btn--primary"
          onClick={() => {
            setIsModalOpen(true)
            setFormError(null)
          }}
          style={{ display: 'flex', alignItems: 'center', gap: 6 }}
        >
          <Plus size={16} /> Connect AWS Account
        </button>
      </div>

      {/* Success Feedback Banner */}
      {bannerSuccessMsg && (
        <div
          role="status"
          style={{
            background: 'rgba(16, 185, 129, 0.1)',
            border: '1px solid rgba(16, 185, 129, 0.35)',
            color: '#6ee7b7',
            borderRadius: 8,
            padding: '10px 16px',
            marginBottom: 16,
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            fontSize: 13,
          }}
        >
          <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <CheckCircle size={16} color="#10b981" /> {bannerSuccessMsg}
          </span>
          <button
            type="button"
            onClick={() => setBannerSuccessMsg(null)}
            style={{ background: 'none', border: 'none', color: 'inherit', cursor: 'pointer', fontSize: 16 }}
            aria-label="Dismiss message"
          >
            ×
          </button>
        </div>
      )}

      {/* Backend STS Identity Health Banner */}
      <div
        style={{
          background: awsLoading
            ? 'rgba(56, 189, 248, 0.08)'
            : awsIdentity?.connected
            ? 'rgba(34, 197, 94, 0.08)'
            : 'rgba(239, 68, 68, 0.08)',
          border: `1px solid ${
            awsLoading
              ? 'rgba(56, 189, 248, 0.3)'
              : awsIdentity?.connected
              ? 'rgba(34, 197, 94, 0.3)'
              : 'rgba(239, 68, 68, 0.3)'
          }`,
          borderRadius: 10,
          padding: '16px 20px',
          marginBottom: 24,
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 12 }}>
          <div style={{ flex: 1 }}>
            <div style={{ fontWeight: 600, fontSize: 16, display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              {awsLoading || awsFetching ? (
                <>
                  <RefreshCw size={18} className="spin" color="#38bdf8" /> Verifying AWS STS Identity…
                </>
              ) : awsIdentity?.connected ? (
                <>
                  <CheckCircle size={18} color="#22c55e" /> Active AWS STS Identity Verified
                  <span className="pill" style={{ fontSize: 11, background: 'rgba(34,197,94,0.18)', color: '#4ade80' }}>
                    {awsIdentity.status || 'CONNECTED'}
                  </span>
                </>
              ) : (
                <>
                  <AlertTriangle size={18} color="#ef4444" /> AWS STS Connection Unavailable
                  <span className="pill" style={{ fontSize: 11, background: 'rgba(239,68,68,0.18)', color: '#f87171' }}>
                    {awsIdentity?.errorCategory || awsIdentity?.status || 'DISCONNECTED'}
                  </span>
                </>
              )}
            </div>

            {awsIdentity?.connected ? (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px 24px', fontSize: 13, color: 'var(--color-text-subtle)', marginTop: 10 }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <Terminal size={14} color="#38bdf8" />
                  Profile: <strong className="mono" style={{ color: '#e2e8f0' }}>{awsIdentity.profileName || 'default-chain'}</strong>
                </span>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <Globe size={14} color="#38bdf8" />
                  Region: <strong className="mono" style={{ color: '#e2e8f0' }}>{awsIdentity.region || 'us-east-1'}</strong>
                </span>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <ShieldCheck size={14} color="#4ade80" />
                  Account ID: <strong className="mono" style={{ color: '#ffffff' }}>{awsIdentity.accountId}</strong>
                </span>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <UserCheck size={14} color="#a78bfa" />
                  Identity: <strong className="mono" style={{ color: '#e2e8f0' }}>{awsIdentity.identityName || awsIdentity.arn}</strong>
                </span>
                {awsIdentity.verifiedAt && (
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                    <Clock size={14} color="#94a3b8" />
                    Last STS Check: {new Date(awsIdentity.verifiedAt).toLocaleString()}
                  </span>
                )}
              </div>
            ) : (
              <div style={{ fontSize: 13, color: '#fca5a5', marginTop: 8 }}>
                {awsQueryError instanceof Error
                  ? awsQueryError.message
                  : awsIdentity?.message || 'Configure AWS_PROFILE / AWS CLI credentials on the backend server and click Re-verify STS.'}
                {awsIdentity?.profileName && (
                  <div style={{ fontSize: 12, color: 'var(--color-text-subtle)', marginTop: 4 }}>
                    Configured backend profile: <span className="mono">{awsIdentity.profileName}</span> · Region:{' '}
                    <span className="mono">{awsIdentity.region || 'us-east-1'}</span>
                  </div>
                )}
              </div>
            )}
          </div>

          <button
            className="btn"
            onClick={handleReverifyGlobalSts}
            disabled={awsFetching}
            style={{ display: 'flex', alignItems: 'center', gap: 6 }}
          >
            <RefreshCw size={14} className={awsFetching ? 'spin' : ''} />
            {awsFetching ? 'Verifying STS…' : 'Re-verify STS'}
          </button>
        </div>
      </div>

      {/* Accounts List */}
      <div className="grid grid--metrics">
        {data.length === 0 && (
          <div className="card" style={{ gridColumn: '1 / -1', padding: '36px 24px', textAlign: 'center' }}>
            <ShieldCheck size={40} style={{ margin: '0 auto 12px', opacity: 0.5 }} />
            <h3>No Cloud Accounts Connected</h3>
            <p className="hint" style={{ maxWidth: 520, margin: '8px auto 20px' }}>
              Connect your AWS account using the backend&apos;s configured AWS CLI profile or an IAM AssumeRole ARN. Sentinel never asks for or stores AWS secret keys in your browser.
            </p>
            <button className="btn btn--primary" onClick={() => setIsModalOpen(true)}>
              Connect Your AWS Account
            </button>
          </div>
        )}

        {data.map((a) => {
          const isConnected = a.status === 'CONNECTED'
          const isDisconnected = a.status === 'DISCONNECTED'
          const isVerifying = verifyingId === a.id
          const palette = statusColors(a.status)

          return (
            <section className="card" key={a.id} aria-label={a.accountName}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                <div>
                  <div className="label">AWS Provider · {a.region}</div>
                  <h2 style={{ marginTop: 4 }}>{a.accountName}</h2>
                  <div className="mono hint" style={{ marginTop: 2 }}>Account ID: {a.accountIdentifier}</div>
                </div>
                <span
                  className="pill"
                  style={{
                    background: palette.bg,
                    color: palette.text,
                    border: `1px solid ${palette.border}`,
                    fontWeight: 600,
                  }}
                >
                  {a.status || 'UNKNOWN'}
                </span>
              </div>

              <div style={{ margin: '16px 0', fontSize: 13, display: 'flex', flexDirection: 'column', gap: 6 }}>
                <div>
                  <span style={{ color: 'var(--color-text-subtle)' }}>AWS Profile: </span>
                  <span className="mono" style={{ fontSize: 12 }}>
                    {a.awsProfile || 'default-chain'}
                  </span>
                </div>
                <div>
                  <span style={{ color: 'var(--color-text-subtle)' }}>Scan Mode / Role: </span>
                  <span className="mono" style={{ fontSize: 12 }}>
                    {a.roleArn || 'Shared AWS CLI Profile'}
                  </span>
                </div>
                {(a.callerIdentity || a.callerArn) && (
                  <div>
                    <span style={{ color: 'var(--color-text-subtle)' }}>Verified Identity: </span>
                    <span className="mono" style={{ fontSize: 12 }} title={a.callerArn || ''}>
                      {a.callerIdentity ? `${a.callerIdentity} (${a.callerArn || ''})` : a.callerArn}
                    </span>
                  </div>
                )}
                {a.remediationRoleArn && (
                  <div>
                    <span style={{ color: 'var(--color-text-subtle)' }}>Remediation Role: </span>
                    <span className="mono" style={{ fontSize: 12 }}>{a.remediationRoleArn}</span>
                  </div>
                )}
                {a.externalId && a.roleArn && (
                  <div>
                    <span style={{ color: 'var(--color-text-subtle)' }}>External ID: </span>
                    <span className="mono" style={{ fontSize: 12 }}>{a.externalId}</span>
                  </div>
                )}
                {a.lastValidatedAt && (
                  <div className="hint" style={{ marginTop: 4, display: 'flex', alignItems: 'center', gap: 5 }}>
                    <Clock size={12} />
                    Last STS verification: {new Date(a.lastValidatedAt).toLocaleString()}
                  </div>
                )}
                {a.lastError && (
                  <div
                    role="alert"
                    style={{
                      color: '#fca5a5',
                      fontSize: 12,
                      background: 'rgba(239, 68, 68, 0.12)',
                      border: '1px solid rgba(239, 68, 68, 0.3)',
                      padding: '8px 10px',
                      borderRadius: 6,
                      marginTop: 6,
                      display: 'flex',
                      alignItems: 'flex-start',
                      gap: 6,
                    }}
                  >
                    <XCircle size={14} color="#ef4444" style={{ flexShrink: 0, marginTop: 2 }} />
                    <span>{a.lastError}</span>
                  </div>
                )}
              </div>

              <div className="row" style={{ marginTop: 16, gap: 8, flexWrap: 'wrap' }}>
                {String(a.id) === String(selectedAccountId) ? (
                  <span
                    className="pill"
                    style={{
                      background: 'rgba(56, 189, 248, 0.16)',
                      color: '#38bdf8',
                      border: '1px solid rgba(56, 189, 248, 0.35)',
                      fontWeight: 600,
                    }}
                  >
                    Active in Console
                  </span>
                ) : (
                  <button
                    className="btn"
                    onClick={() => {
                      selectAccount(a.id)
                      toast(`Switched console view to ${a.accountName} (${a.accountIdentifier})`)
                    }}
                  >
                    Select Account
                  </button>
                )}
                <button
                  className={`btn ${!isConnected ? 'btn--primary' : ''}`}
                  disabled={isVerifying}
                  onClick={() => handleVerify(a.id)}
                  style={{ display: 'flex', alignItems: 'center', gap: 6 }}
                >
                  <RefreshCw size={13} className={isVerifying ? 'spin' : ''} />
                  {isVerifying
                    ? 'Verifying STS…'
                    : isDisconnected
                    ? 'Reconnect & Verify'
                    : 'Verify Connection'}
                </button>
                {!isDisconnected && (
                  <button
                    className="btn"
                    style={{ color: '#f87171', display: 'flex', alignItems: 'center', gap: 6 }}
                    onClick={() => setDisconnectTarget(a)}
                  >
                    <PowerOff size={13} /> Disconnect
                  </button>
                )}
              </div>
            </section>
          )
        })}
      </div>

      {/* Connect AWS Account Modal */}
      <Modal
        open={isModalOpen}
        title="Connect & Verify AWS Account"
        onClose={() => setIsModalOpen(false)}
        footer={null}
      >
        <div style={{ marginBottom: 16 }}>
          <div style={{ display: 'flex', gap: 8, borderBottom: '1px solid var(--color-border)', paddingBottom: 8, marginBottom: 16 }}>
            <button
              className={`btn ${activeTab === 'form' ? 'btn--primary' : ''}`}
              onClick={() => setActiveTab('form')}
              style={{ fontSize: 13 }}
            >
              Connection Details
            </button>
            <button
              className={`btn ${activeTab === 'guide' ? 'btn--primary' : ''}`}
              onClick={() => setActiveTab('guide')}
              style={{ fontSize: 13 }}
            >
              IAM Trust & Policy Setup
            </button>
          </div>

          {formError && (
            <div
              role="alert"
              style={{
                background: 'rgba(239, 68, 68, 0.15)',
                border: '1px solid #ef4444',
                color: '#fca5a5',
                padding: '10px 14px',
                borderRadius: 6,
                marginBottom: 16,
                fontSize: 13,
              }}
            >
              {formError}
            </div>
          )}

          {activeTab === 'form' ? (
            <form onSubmit={handleConnectSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div
                style={{
                  background: 'rgba(56, 189, 248, 0.08)',
                  border: '1px solid rgba(56, 189, 248, 0.25)',
                  borderRadius: 6,
                  padding: '8px 12px',
                  fontSize: 12,
                  color: '#bae6fd',
                }}
              >
                Sentinel verifies your identity via AWS STS on the backend server. Never enter AWS access keys or secret keys in browser forms.
              </div>

              <div>
                <label style={{ display: 'block', fontSize: 13, marginBottom: 4 }}>AWS CLI Profile Name</label>
                <input
                  type="text"
                  placeholder="e.g. cspm-new (leave blank to use backend AWS_PROFILE)"
                  value={awsProfile}
                  onChange={(e) => setAwsProfile(e.target.value)}
                  style={{ width: '100%', padding: '8px 12px', background: 'var(--color-surface)', border: '1px solid var(--color-border)', borderRadius: 6, color: 'inherit' }}
                />
                <span className="hint" style={{ fontSize: 11 }}>
                  Loads credentials safely from your server&apos;s shared AWS credentials/config files.
                </span>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: 13, marginBottom: 4 }}>Target AWS Region</label>
                <select
                  value={region}
                  onChange={(e) => setRegion(e.target.value)}
                  style={{ width: '100%', padding: '8px 12px', background: 'var(--color-surface)', border: '1px solid var(--color-border)', borderRadius: 6, color: 'inherit' }}
                >
                  {REGIONS.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: 13, marginBottom: 4 }}>Account Alias (Optional)</label>
                <input
                  type="text"
                  placeholder="Auto-named from STS identity if blank"
                  value={accountName}
                  onChange={(e) => setAccountName(e.target.value)}
                  style={{ width: '100%', padding: '8px 12px', background: 'var(--color-surface)', border: '1px solid var(--color-border)', borderRadius: 6, color: 'inherit' }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: 13, marginBottom: 4 }}>Expected AWS Account ID (Optional — 12 digits)</label>
                <input
                  type="text"
                  maxLength={12}
                  placeholder="Leave blank to auto-detect dynamically via AWS STS"
                  value={accountIdentifier}
                  onChange={(e) => setAccountIdentifier(e.target.value.replace(/\D/g, ''))}
                  style={{ width: '100%', padding: '8px 12px', background: 'var(--color-surface)', border: '1px solid var(--color-border)', borderRadius: 6, color: 'inherit' }}
                />
                <span className="hint" style={{ fontSize: 11 }}>
                  STS GetCallerIdentity automatically discovers and verifies the active AWS Account ID.
                </span>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: 13, marginBottom: 4 }}>Cross-Account Scan Role ARN (Optional)</label>
                <input
                  type="text"
                  placeholder="arn:aws:iam::123456789012:role/SentinelCspmScanRole"
                  value={roleArn}
                  onChange={(e) => setRoleArn(e.target.value)}
                  style={{ width: '100%', padding: '8px 12px', background: 'var(--color-surface)', border: '1px solid var(--color-border)', borderRadius: 6, color: 'inherit' }}
                />
                <span className="hint" style={{ fontSize: 11 }}>
                  Leave blank to authenticate directly with the selected AWS CLI profile.
                </span>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: 13, marginBottom: 4 }}>Remediation Role ARN (Optional)</label>
                <input
                  type="text"
                  placeholder="arn:aws:iam::123456789012:role/SentinelCspmRemediationRole"
                  value={remediationRoleArn}
                  onChange={(e) => setRemediationRoleArn(e.target.value)}
                  style={{ width: '100%', padding: '8px 12px', background: 'var(--color-surface)', border: '1px solid var(--color-border)', borderRadius: 6, color: 'inherit' }}
                />
              </div>

              {guidance?.externalId && roleArn.trim() && (
                <div style={{ background: 'var(--color-surface)', padding: 10, borderRadius: 6, border: '1px solid var(--color-border)' }}>
                  <div style={{ fontSize: 12, color: 'var(--color-text-subtle)' }}>Unique External ID for Cross-Account Trust:</div>
                  <div className="mono" style={{ fontSize: 13, fontWeight: 600, color: '#38bdf8', marginTop: 2 }}>{guidance.externalId}</div>
                </div>
              )}

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 12 }}>
                <button type="button" className="btn" onClick={() => setIsModalOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn--primary" disabled={connectMutation.isPending}>
                  {connectMutation.isPending ? 'Verifying with AWS STS…' : 'Verify & Connect Account'}
                </button>
              </div>
            </form>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16, maxHeight: '60vh', overflowY: 'auto' }}>
              <div>
                <h4>1. IAM Trust Relationship (AssumeRole Policy)</h4>
                <p className="hint">Attach this trust policy to your IAM Role if using cross-account AssumeRole:</p>
                <pre style={{ background: 'var(--color-surface)', padding: 12, borderRadius: 6, fontSize: 11, overflowX: 'auto', marginTop: 6 }}>
                  {guidance?.trustPolicyTemplate || 'Loading template…'}
                </pre>
              </div>

              <div>
                <h4>2. Read-Only Scan Policy</h4>
                <p className="hint">Least-privilege read-only permissions required for AWS discovery and evaluation:</p>
                <pre style={{ background: 'var(--color-surface)', padding: 12, borderRadius: 6, fontSize: 11, overflowX: 'auto', marginTop: 6 }}>
                  {guidance?.scanPolicyTemplate || 'Loading template…'}
                </pre>
              </div>

              <div>
                <h4>3. Remediation Policy (Optional)</h4>
                <p className="hint">Separate allowlisted policy used ONLY when you explicitly approve a remediation:</p>
                <pre style={{ background: 'var(--color-surface)', padding: 12, borderRadius: 6, fontSize: 11, overflowX: 'auto', marginTop: 6 }}>
                  {guidance?.remediationPolicyTemplate || 'Loading template…'}
                </pre>
              </div>

              <button className="btn btn--primary" onClick={() => setActiveTab('form')}>
                Back to Connection Form
              </button>
            </div>
          )}
        </div>
      </Modal>

      {/* Disconnect Confirmation Modal */}
      <Modal
        open={disconnectTarget !== null}
        title="Disconnect AWS Account"
        onClose={() => !disconnecting && setDisconnectTarget(null)}
        footer={
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
            <button
              type="button"
              className="btn"
              disabled={disconnecting}
              onClick={() => setDisconnectTarget(null)}
            >
              Cancel
            </button>
            <button
              type="button"
              className="btn"
              disabled={disconnecting}
              onClick={handleConfirmDisconnect}
              style={{
                background: 'rgba(239, 68, 68, 0.2)',
                border: '1px solid #ef4444',
                color: '#fca5a5',
              }}
            >
              {disconnecting ? 'Disconnecting…' : 'Confirm Disconnect'}
            </button>
          </div>
        }
      >
        {disconnectTarget && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12, fontSize: 14 }}>
            <p style={{ margin: 0 }}>
              Are you sure you want to disconnect <strong>{disconnectTarget.accountName}</strong> (
              <span className="mono">{disconnectTarget.accountIdentifier}</span>)?
            </p>
            <div
              style={{
                background: 'rgba(56, 189, 248, 0.08)',
                border: '1px solid rgba(56, 189, 248, 0.25)',
                borderRadius: 6,
                padding: '10px 12px',
                fontSize: 12,
                color: '#cbd5e1',
              }}
            >
              New AWS scans will be paused until you reconnect and verify STS identity. All existing scan history, discovered cloud assets, and security findings in PostgreSQL will be preserved.
            </div>
          </div>
        )}
      </Modal>
    </>
  )
}
