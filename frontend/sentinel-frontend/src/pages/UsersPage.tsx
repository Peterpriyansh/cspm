import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ShieldCheck,
  ShieldAlert,
  User as UserIcon,
  UserPlus,
  Search,
  Database,
  Lock,
  CheckCircle2,
  RefreshCw,
  ArrowUpRight,
  ArrowDownRight,
  Building,
  Mail,
  Copy,
  Check,
  Trash2,
  Plus,
  Users
} from 'lucide-react'
import { useAuth } from '@/app/providers/AuthProvider'
import {
  getMyOrganizations,
  getOrgMembers,
  getOrgInvitations,
  inviteOrgMember,
  updateOrgMemberRole,
  removeOrgMember,
  createOrganization,
  type OrganizationMembershipDto,
  type OrgMemberDto,
  type InvitationDto
} from '@/services/organizationService'
import '@/components/ui/ui.css'

type User = {
  id: number
  email: string
  name: string
  role: string
}

const API_URL = 'http://localhost:8080'

export default function UsersPage() {
  const { user: currentUser, isAdmin } = useAuth()
  const [activeTab, setActiveTab] = useState<'org' | 'users' | 'matrix'>('org')

  // Organization state
  const [myOrgs, setMyOrgs] = useState<OrganizationMembershipDto[]>([])
  const [selectedOrgId, setSelectedOrgId] = useState<number | null>(null)
  const [members, setMembers] = useState<OrgMemberDto[]>([])
  const [invitations, setInvitations] = useState<InvitationDto[]>([])
  const [orgLoading, setOrgLoading] = useState(false)
  const [orgError, setOrgError] = useState('')

  // Invite modal state
  const [showInviteModal, setShowInviteModal] = useState(false)
  const [inviteEmail, setInviteEmail] = useState('')
  const [inviteRole, setInviteRole] = useState<'ORG_ADMIN' | 'SECURITY_ANALYST' | 'REMEDIATOR' | 'VIEWER'>('SECURITY_ANALYST')
  const [inviteLoading, setInviteLoading] = useState(false)
  const [inviteSuccess, setInviteSuccess] = useState('')
  const [copiedToken, setCopiedToken] = useState<string | null>(null)

  // New org modal state
  const [showNewOrgModal, setShowNewOrgModal] = useState(false)
  const [newOrgName, setNewOrgName] = useState('')
  const [newOrgLoading, setNewOrgLoading] = useState(false)

  // System identities state
  const [users, setUsers] = useState<User[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [searchTerm, setSearchTerm] = useState('')
  const [updatingId, setUpdatingId] = useState<number | null>(null)

  async function loadUsers() {
    try {
      setLoading(true)
      setError('')

      const token = localStorage.getItem('cspm_token')
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
      }
      if (token) {
        headers['Authorization'] = `Bearer ${token}`
      }

      const response = await fetch(`${API_URL}/api/users`, {
        method: 'GET',
        headers,
      })

      if (!response.ok) {
        const text = await response.text()
        throw new Error(text || `Failed to load users (${response.status})`)
      }

      const data = await response.json()
      if (Array.isArray(data)) {
        setUsers(data)
      } else {
        setUsers([])
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load users')
    } finally {
      setLoading(false)
    }
  }

  async function loadOrganizations() {
    try {
      setOrgLoading(true)
      setOrgError('')
      const orgs = await getMyOrganizations()
      setMyOrgs(orgs)
      if (orgs.length > 0 && (!selectedOrgId || !orgs.some(o => o.organizationId === selectedOrgId))) {
        setSelectedOrgId(orgs[0].organizationId)
      }
    } catch (err: any) {
      setOrgError(err.message || 'Failed to load organizations')
    } finally {
      setOrgLoading(false)
    }
  }

  async function loadOrgData(orgId: number) {
    try {
      setOrgLoading(true)
      const [membersData, invitesData] = await Promise.all([
        getOrgMembers(orgId).catch(() => []),
        getOrgInvitations(orgId).catch(() => [])
      ])
      setMembers(membersData)
      setInvitations(invitesData)
    } catch (err: any) {
      setOrgError(err.message || 'Failed to load organization members')
    } finally {
      setOrgLoading(false)
    }
  }

  useEffect(() => {
    loadUsers()
    loadOrganizations()
  }, [])

  useEffect(() => {
    if (selectedOrgId) {
      loadOrgData(selectedOrgId)
    }
  }, [selectedOrgId])

  async function handleRoleChange(userId: number, nextRole: 'ADMIN' | 'USER') {
    try {
      setUpdatingId(userId)
      const res = await fetch(`${API_URL}/api/users/${userId}/role`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ role: nextRole })
      })
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}))
        throw new Error(errData.message || 'Failed to update user role')
      }
      setUsers((prev) =>
        prev.map((u) => (u.id === userId ? { ...u, role: nextRole } : u))
      )
    } catch (err: any) {
      alert(err.message || 'Error updating user role in PostgreSQL')
    } finally {
      setUpdatingId(null)
    }
  }

  async function handleSendInvite(e: React.FormEvent) {
    e.preventDefault()
    if (!selectedOrgId || !inviteEmail.trim()) return
    try {
      setInviteLoading(true)
      setInviteSuccess('')
      const inv = await inviteOrgMember(selectedOrgId, inviteEmail.trim(), inviteRole)
      setInviteSuccess(`Invitation sent! Token: ${inv.token}`)
      setInviteEmail('')
      loadOrgData(selectedOrgId)
    } catch (err: any) {
      alert(err.message || 'Failed to send invitation')
    } finally {
      setInviteLoading(false)
    }
  }

  async function handleUpdateOrgRole(userId: number, role: string) {
    if (!selectedOrgId) return
    try {
      await updateOrgMemberRole(selectedOrgId, userId, role)
      loadOrgData(selectedOrgId)
    } catch (err: any) {
      alert(err.message || 'Failed to update member role')
    }
  }

  async function handleRemoveMember(userId: number) {
    if (!selectedOrgId || !confirm('Are you sure you want to remove this member?')) return
    try {
      await removeOrgMember(selectedOrgId, userId)
      loadOrgData(selectedOrgId)
    } catch (err: any) {
      alert(err.message || 'Failed to remove member')
    }
  }

  async function handleCreateOrg(e: React.FormEvent) {
    e.preventDefault()
    if (!newOrgName.trim()) return
    try {
      setNewOrgLoading(true)
      const created = await createOrganization(newOrgName.trim())
      setShowNewOrgModal(false)
      setNewOrgName('')
      await loadOrganizations()
      setSelectedOrgId(created.id)
    } catch (err: any) {
      alert(err.message || 'Failed to create organization')
    } finally {
      setNewOrgLoading(false)
    }
  }

  function copyToClipboard(text: string) {
    navigator.clipboard.writeText(text)
    setCopiedToken(text)
    setTimeout(() => setCopiedToken(null), 2000)
  }

  const filteredUsers = users.filter(
    (u) =>
      u.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      u.email.toLowerCase().includes(searchTerm.toLowerCase()) ||
      u.role.toLowerCase().includes(searchTerm.toLowerCase())
  )

  const adminCount = users.filter((u) => u.role === 'ADMIN').length
  const operatorCount = users.filter((u) => u.role !== 'ADMIN').length
  const currentOrg = myOrgs.find((o) => o.organizationId === selectedOrgId)
  const isOrgAdmin = currentOrg?.role === 'ORG_ADMIN' || currentOrg?.role === 'PLATFORM_ADMIN' || isAdmin

  return (
    <div style={{ maxWidth: 1200, margin: '0 auto', paddingBottom: 40 }}>
      {/* Page Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20, flexWrap: 'wrap', gap: 16 }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <h1 style={{ fontSize: 28, fontWeight: 700, margin: 0, letterSpacing: '-0.02em' }}>Access & Organization Control</h1>
            <span style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 5,
              fontSize: 11,
              fontWeight: 700,
              padding: '4px 10px',
              borderRadius: 20,
              background: 'rgba(139, 92, 246, 0.15)',
              border: '1px solid rgba(139, 92, 246, 0.4)',
              color: '#c4b5fd'
            }}>
              <ShieldCheck size={13} />
              SaaS Multi-Tenant RBAC
            </span>
          </div>
          <p style={{ color: '#94a3b8', fontSize: 14, marginTop: 6, margin: 0 }}>
            Manage SaaS organizations, invite security collaborators, assign enterprise roles, and audit identity access.
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <button
            onClick={() => {
              loadUsers()
              if (selectedOrgId) loadOrgData(selectedOrgId)
            }}
            className="btn"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              background: 'rgba(255, 255, 255, 0.05)',
              border: '1px solid rgba(255, 255, 255, 0.12)',
              color: '#ffffff',
              padding: '8px 14px',
              borderRadius: 8,
              fontSize: 13,
              cursor: 'pointer'
            }}
          >
            <RefreshCw size={14} className={loading || orgLoading ? 'spin' : ''} />
            Refresh
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div style={{ display: 'flex', gap: 8, borderBottom: '1px solid rgba(255,255,255,0.1)', marginBottom: 24 }}>
        <button
          onClick={() => setActiveTab('org')}
          style={{
            padding: '10px 18px',
            background: 'none',
            border: 'none',
            borderBottom: activeTab === 'org' ? '2px solid #4f8cff' : '2px solid transparent',
            color: activeTab === 'org' ? '#4f8cff' : '#94a3b8',
            fontWeight: 600,
            fontSize: 14,
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            gap: 8
          }}
        >
          <Building size={16} />
          Organization & Members ({members.length})
        </button>

        <button
          onClick={() => setActiveTab('users')}
          style={{
            padding: '10px 18px',
            background: 'none',
            border: 'none',
            borderBottom: activeTab === 'users' ? '2px solid #4f8cff' : '2px solid transparent',
            color: activeTab === 'users' ? '#4f8cff' : '#94a3b8',
            fontWeight: 600,
            fontSize: 14,
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            gap: 8
          }}
        >
          <Users size={16} />
          System Identities ({users.length})
        </button>

        <button
          onClick={() => setActiveTab('matrix')}
          style={{
            padding: '10px 18px',
            background: 'none',
            border: 'none',
            borderBottom: activeTab === 'matrix' ? '2px solid #4f8cff' : '2px solid transparent',
            color: activeTab === 'matrix' ? '#4f8cff' : '#94a3b8',
            fontWeight: 600,
            fontSize: 14,
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            gap: 8
          }}
        >
          <Lock size={16} />
          Enterprise RBAC Matrix
        </button>
      </div>

      {/* TAB 1: Organization & Members */}
      {activeTab === 'org' && (
        <div>
          {/* Org Selector & Controls */}
          <div className="card" style={{ padding: 20, marginBottom: 20 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 14 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <div style={{ width: 42, height: 42, borderRadius: 10, background: 'rgba(79, 140, 255, 0.15)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <Building size={22} color="#4f8cff" />
                </div>
                <div>
                  <div style={{ fontSize: 11, textTransform: 'uppercase', color: '#64748b', fontWeight: 600, letterSpacing: '0.05em' }}>Current Organization</div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <select
                      value={selectedOrgId ?? ''}
                      onChange={(e) => setSelectedOrgId(Number(e.target.value))}
                      style={{
                        fontSize: 16,
                        fontWeight: 700,
                        background: 'transparent',
                        border: '1px solid rgba(255,255,255,0.15)',
                        color: '#ffffff',
                        padding: '4px 10px',
                        borderRadius: 6,
                        outline: 'none',
                        cursor: 'pointer'
                      }}
                    >
                      {myOrgs.map((o) => (
                        <option key={o.organizationId} value={o.organizationId} style={{ background: '#0f172a' }}>
                          {o.organizationName} ({o.role})
                        </option>
                      ))}
                    </select>
                    {currentOrg && (
                      <span className="pill" style={{ background: 'rgba(52, 178, 123, 0.15)', color: '#34b27b', border: '1px solid rgba(52, 178, 123, 0.3)' }}>
                        Your Role: {currentOrg.role}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <div style={{ display: 'flex', gap: 10 }}>
                <button
                  onClick={() => setShowNewOrgModal(true)}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 6,
                    padding: '8px 14px',
                    borderRadius: 8,
                    background: 'rgba(255,255,255,0.06)',
                    border: '1px solid rgba(255,255,255,0.12)',
                    color: '#ffffff',
                    fontSize: 13,
                    fontWeight: 500,
                    cursor: 'pointer'
                  }}
                >
                  <Plus size={15} /> New Organization
                </button>

                {isOrgAdmin && (
                  <button
                    onClick={() => {
                      setShowInviteModal(true)
                      setInviteSuccess('')
                    }}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 6,
                      padding: '8px 16px',
                      borderRadius: 8,
                      background: 'linear-gradient(135deg, #4f8cff, #38bdf8)',
                      border: 'none',
                      color: '#ffffff',
                      fontSize: 13,
                      fontWeight: 600,
                      cursor: 'pointer',
                      boxShadow: '0 4px 12px rgba(79, 140, 255, 0.3)'
                    }}
                  >
                    <UserPlus size={15} /> Invite Member
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Members Table */}
          <div className="card" style={{ padding: 24, marginBottom: 24 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
              <div>
                <h3 style={{ margin: 0, fontSize: 17, fontWeight: 600 }}>Active Organization Members</h3>
                <p style={{ color: '#94a3b8', fontSize: 13, margin: '4px 0 0' }}>
                  Users authorized to access cloud scans, findings, and remediation workflows within this organization.
                </p>
              </div>
            </div>

            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Member</th>
                    <th>Email Address</th>
                    <th>SaaS RBAC Role</th>
                    <th>Joined</th>
                    {isOrgAdmin && <th style={{ textAlign: 'right' }}>Actions</th>}
                  </tr>
                </thead>
                <tbody>
                  {orgLoading ? (
                    <tr>
                      <td colSpan={isOrgAdmin ? 5 : 4} style={{ textAlign: 'center', padding: 28, color: '#94a3b8' }}>
                        Loading members...
                      </td>
                    </tr>
                  ) : members.length === 0 ? (
                    <tr>
                      <td colSpan={isOrgAdmin ? 5 : 4} style={{ textAlign: 'center', padding: 28, color: '#94a3b8' }}>
                        No members found in this organization.
                      </td>
                    </tr>
                  ) : (
                    members.map((m) => {
                      const isMe = m.email === currentUser?.email
                      return (
                        <tr key={m.id}>
                          <td>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                              <div style={{
                                width: 32,
                                height: 32,
                                borderRadius: '50%',
                                background: m.role === 'PLATFORM_ADMIN' ? 'linear-gradient(135deg, #ef4444, #dc2626)' :
                                            m.role === 'ORG_ADMIN' ? 'linear-gradient(135deg, #8b5cf6, #6d28d9)' :
                                            m.role === 'SECURITY_ANALYST' ? 'linear-gradient(135deg, #0284c7, #0369a1)' :
                                            'linear-gradient(135deg, #10b981, #059669)',
                                color: '#ffffff',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                fontSize: 12,
                                fontWeight: 700
                              }}>
                                {m.name.slice(0, 2).toUpperCase()}
                              </div>
                              <span style={{ fontWeight: 600, color: '#ffffff' }}>
                                {m.name} {isMe && <span style={{ fontSize: 11, color: '#818cf8', fontWeight: 400 }}>(You)</span>}
                              </span>
                            </div>
                          </td>
                          <td style={{ fontFamily: 'monospace', color: '#94a3b8' }}>{m.email}</td>
                          <td>
                            {isOrgAdmin && !isMe ? (
                              <select
                                value={m.role}
                                onChange={(e) => handleUpdateOrgRole(m.userId, e.target.value)}
                                style={{
                                  padding: '4px 8px',
                                  borderRadius: 6,
                                  background: 'rgba(255,255,255,0.06)',
                                  border: '1px solid rgba(255,255,255,0.15)',
                                  color: '#ffffff',
                                  fontSize: 12,
                                  fontWeight: 600,
                                  cursor: 'pointer'
                                }}
                              >
                                <option value="ORG_ADMIN" style={{ background: '#0f172a' }}>ORG_ADMIN</option>
                                <option value="SECURITY_ANALYST" style={{ background: '#0f172a' }}>SECURITY_ANALYST</option>
                                <option value="REMEDIATOR" style={{ background: '#0f172a' }}>REMEDIATOR</option>
                                <option value="VIEWER" style={{ background: '#0f172a' }}>VIEWER</option>
                              </select>
                            ) : (
                              <span className="pill" style={{
                                background: m.role === 'PLATFORM_ADMIN' ? 'rgba(239,68,68,0.15)' :
                                            m.role === 'ORG_ADMIN' ? 'rgba(139,92,246,0.15)' :
                                            m.role === 'SECURITY_ANALYST' ? 'rgba(56,189,248,0.15)' :
                                            'rgba(34,197,94,0.15)',
                                color: m.role === 'PLATFORM_ADMIN' ? '#f87171' :
                                       m.role === 'ORG_ADMIN' ? '#c4b5fd' :
                                       m.role === 'SECURITY_ANALYST' ? '#7dd3fc' :
                                       '#86efac',
                                border: '1px solid rgba(255,255,255,0.1)'
                              }}>
                                {m.role}
                              </span>
                            )}
                          </td>
                          <td style={{ color: '#64748b', fontSize: 13 }}>
                            {new Date(m.joinedAt).toLocaleDateString()}
                          </td>
                          {isOrgAdmin && (
                            <td style={{ textAlign: 'right' }}>
                              {!isMe && (
                                <button
                                  onClick={() => handleRemoveMember(m.userId)}
                                  style={{
                                    background: 'none',
                                    border: 'none',
                                    color: '#ef4444',
                                    cursor: 'pointer',
                                    padding: '4px 8px'
                                  }}
                                  title="Remove member"
                                >
                                  <Trash2 size={15} />
                                </button>
                              )}
                            </td>
                          )}
                        </tr>
                      )
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Pending Invitations Table */}
          {invitations.length > 0 && (
            <div className="card" style={{ padding: 24 }}>
              <h3 style={{ margin: '0 0 12px 0', fontSize: 16, fontWeight: 600 }}>Pending Invitations ({invitations.length})</h3>
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Email</th>
                      <th>Target Role</th>
                      <th>Invitation Token</th>
                      <th>Expires At</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {invitations.map((inv) => (
                      <tr key={inv.id}>
                        <td style={{ fontWeight: 600, color: '#ffffff' }}>{inv.email}</td>
                        <td><span className="pill">{inv.role}</span></td>
                        <td>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                            <span style={{ fontFamily: 'monospace', fontSize: 12, color: '#94a3b8' }}>
                              {inv.token.slice(0, 16)}…
                            </span>
                            <button
                              onClick={() => copyToClipboard(inv.token)}
                              style={{ background: 'none', border: 'none', color: '#4f8cff', cursor: 'pointer', padding: 2 }}
                              title="Copy token"
                            >
                              {copiedToken === inv.token ? <Check size={14} color="#34b27b" /> : <Copy size={14} />}
                            </button>
                          </div>
                        </td>
                        <td style={{ color: '#64748b', fontSize: 12 }}>{new Date(inv.expiresAt).toLocaleString()}</td>
                        <td>
                          <span className="pill" style={{ background: 'rgba(234, 179, 8, 0.15)', color: '#eab308' }}>
                            {inv.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: System Identities (Existing /api/users) */}
      {activeTab === 'users' && (
        <>
          {/* Stats Cards */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 16, marginBottom: 24 }}>
            <div className="card" style={{ padding: '18px 20px', background: 'rgba(255, 255, 255, 0.03)', border: '1px solid rgba(255, 255, 255, 0.08)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: 12, fontWeight: 600, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Total Registered</span>
                <div style={{ width: 32, height: 32, borderRadius: 8, background: 'rgba(99, 102, 241, 0.15)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <UserIcon size={16} color="#818cf8" />
                </div>
              </div>
              <div style={{ fontSize: 32, fontWeight: 700, marginTop: 10, color: '#ffffff' }}>{users.length}</div>
              <div style={{ fontSize: 12, color: '#64748b', marginTop: 4 }}>Stored in PostgreSQL 17</div>
            </div>

            <div className="card" style={{ padding: '18px 20px', background: 'rgba(139, 92, 246, 0.04)', border: '1px solid rgba(139, 92, 246, 0.2)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: 12, fontWeight: 600, color: '#c4b5fd', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Security Admins</span>
                <div style={{ width: 32, height: 32, borderRadius: 8, background: 'rgba(139, 92, 246, 0.2)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <ShieldAlert size={16} color="#c084fc" />
                </div>
              </div>
              <div style={{ fontSize: 32, fontWeight: 700, marginTop: 10, color: '#c4b5fd' }}>{adminCount}</div>
              <div style={{ fontSize: 12, color: '#a78bfa', marginTop: 4 }}>Full Platform & Scan Control</div>
            </div>

            <div className="card" style={{ padding: '18px 20px', background: 'rgba(56, 189, 248, 0.04)', border: '1px solid rgba(56, 189, 248, 0.2)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: 12, fontWeight: 600, color: '#7dd3fc', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Security Operators</span>
                <div style={{ width: 32, height: 32, borderRadius: 8, background: 'rgba(56, 189, 248, 0.2)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <UserIcon size={16} color="#38bdf8" />
                </div>
              </div>
              <div style={{ fontSize: 32, fontWeight: 700, marginTop: 10, color: '#7dd3fc' }}>{operatorCount}</div>
              <div style={{ fontSize: 12, color: '#38bdf8', marginTop: 4 }}>Standard Read-Only Scope</div>
            </div>

            <div className="card" style={{ padding: '18px 20px', background: 'rgba(34, 197, 94, 0.04)', border: '1px solid rgba(34, 197, 94, 0.2)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: 12, fontWeight: 600, color: '#86efac', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Database Status</span>
                <div style={{ width: 32, height: 32, borderRadius: 8, background: 'rgba(34, 197, 94, 0.2)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <Database size={16} color="#4ade80" />
                </div>
              </div>
              <div style={{ fontSize: 20, fontWeight: 700, marginTop: 16, color: '#4ade80', display: 'flex', alignItems: 'center', gap: 6 }}>
                <span style={{ width: 8, height: 8, borderRadius: '50%', background: '#4ade80', display: 'inline-block' }} />
                PostgreSQL 17.11
              </div>
              <div style={{ fontSize: 12, color: '#64748b', marginTop: 4 }}>Host: localhost:5432/cspm_db</div>
            </div>
          </div>

          {/* Users Table Card */}
          <div className="card" style={{ padding: 24 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20, flexWrap: 'wrap', gap: 12 }}>
              <div>
                <h2 style={{ fontSize: 18, fontWeight: 600, margin: 0 }}>Registered Identity Directory</h2>
                <p style={{ color: '#94a3b8', fontSize: 13, marginTop: 4, margin: 0 }}>
                  Live query from <code>users</code> table in PostgreSQL database
                </p>
              </div>

              <div style={{ position: 'relative', width: 280 }}>
                <Search size={16} style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: '#64748b' }} />
                <input
                  type="text"
                  placeholder="Search by name, email, or role..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '8px 12px 8px 36px',
                    borderRadius: 8,
                    background: 'rgba(255, 255, 255, 0.05)',
                    border: '1px solid rgba(255, 255, 255, 0.1)',
                    color: '#ffffff',
                    fontSize: 13,
                    outline: 'none',
                  }}
                />
              </div>
            </div>

            {error && (
              <div style={{ padding: 14, background: 'rgba(239, 68, 68, 0.12)', border: '1px solid rgba(239, 68, 68, 0.3)', borderRadius: 8, color: '#fca5a5', marginBottom: 16 }}>
                Failed to query users: {error}
              </div>
            )}

            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th style={{ width: 60 }}>ID</th>
                    <th>Identity Name</th>
                    <th>Email Address</th>
                    <th>Assigned Role</th>
                    <th>Status</th>
                    {isOrgAdmin && <th style={{ textAlign: 'right' }}>Admin Role Actions</th>}
                  </tr>
                </thead>
                <tbody>
                  {loading ? (
                    <tr>
                      <td colSpan={isOrgAdmin ? 6 : 5} style={{ textAlign: 'center', padding: 32, color: '#94a3b8' }}>
                        <RefreshCw size={20} className="spin" style={{ margin: '0 auto 8px', display: 'block' }} />
                        Loading users from PostgreSQL...
                      </td>
                    </tr>
                  ) : filteredUsers.length === 0 ? (
                    <tr>
                      <td colSpan={isOrgAdmin ? 6 : 5} style={{ textAlign: 'center', padding: 32, color: '#94a3b8' }}>
                        No users matching "{searchTerm}".
                      </td>
                    </tr>
                  ) : (
                    filteredUsers.map((u) => {
                      const isCurrent = currentUser?.email === u.email
                      const isUserAdmin = u.role === 'ADMIN'
                      const isUpdating = updatingId === u.id

                      return (
                        <tr key={u.id} style={{ background: isCurrent ? 'rgba(99, 102, 241, 0.06)' : undefined }}>
                          <td style={{ color: '#64748b', fontFamily: 'monospace', fontWeight: 600 }}>#{u.id}</td>
                          <td>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                              <div style={{
                                width: 32,
                                height: 32,
                                borderRadius: '50%',
                                background: isUserAdmin ? 'linear-gradient(135deg, #8b5cf6, #6d28d9)' : 'linear-gradient(135deg, #0284c7, #0369a1)',
                                color: '#ffffff',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                fontSize: 12,
                                fontWeight: 700
                              }}>
                                {u.name.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase()}
                              </div>
                              <div>
                                <div style={{ fontWeight: 600, color: '#ffffff' }}>
                                  {u.name}
                                  {isCurrent && (
                                    <span style={{ marginLeft: 6, fontSize: 10, background: 'rgba(99, 102, 241, 0.25)', border: '1px solid rgba(99, 102, 241, 0.4)', color: '#a5b4fc', padding: '1px 6px', borderRadius: 10 }}>
                                      You
                                    </span>
                                  )}
                                </div>
                              </div>
                            </div>
                          </td>
                          <td style={{ color: '#94a3b8', fontFamily: 'monospace', fontSize: 13 }}>{u.email}</td>
                          <td>
                            {isUserAdmin ? (
                              <span style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: 5,
                                padding: '3px 10px',
                                borderRadius: 20,
                                background: 'rgba(139, 92, 246, 0.15)',
                                border: '1px solid rgba(139, 92, 246, 0.35)',
                                color: '#c4b5fd',
                                fontSize: 12,
                                fontWeight: 600
                              }}>
                                <ShieldAlert size={12} color="#c084fc" />
                                ADMIN
                              </span>
                            ) : (
                              <span style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: 5,
                                padding: '3px 10px',
                                borderRadius: 20,
                                background: 'rgba(56, 189, 248, 0.12)',
                                border: '1px solid rgba(56, 189, 248, 0.3)',
                                color: '#7dd3fc',
                                fontSize: 12,
                                fontWeight: 600
                              }}>
                                <UserIcon size={12} color="#38bdf8" />
                                OPERATOR
                              </span>
                            )}
                          </td>
                          <td>
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, color: '#4ade80', fontSize: 12, fontWeight: 500 }}>
                              <CheckCircle2 size={13} color="#4ade80" />
                              Active
                            </span>
                          </td>

                          {isOrgAdmin && (
                            <td style={{ textAlign: 'right' }}>
                              {isCurrent ? (
                                <span style={{ fontSize: 11, color: '#64748b' }}>Current User</span>
                              ) : isUserAdmin ? (
                                <button
                                  type="button"
                                  onClick={() => handleRoleChange(u.id, 'USER')}
                                  disabled={isUpdating}
                                  style={{
                                    padding: '4px 10px',
                                    fontSize: 11,
                                    fontWeight: 600,
                                    borderRadius: 6,
                                    background: 'rgba(239, 68, 68, 0.1)',
                                    border: '1px solid rgba(239, 68, 68, 0.25)',
                                    color: '#f87171',
                                    cursor: 'pointer',
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: 4
                                  }}
                                  title="Demote this user to Operator"
                                >
                                  <ArrowDownRight size={12} />
                                  {isUpdating ? 'Updating...' : 'Demote to Operator'}
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => handleRoleChange(u.id, 'ADMIN')}
                                  disabled={isUpdating}
                                  style={{
                                    padding: '4px 10px',
                                    fontSize: 11,
                                    fontWeight: 600,
                                    borderRadius: 6,
                                    background: 'rgba(139, 92, 246, 0.15)',
                                    border: '1px solid rgba(139, 92, 246, 0.35)',
                                    color: '#c4b5fd',
                                    cursor: 'pointer',
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: 4
                                  }}
                                  title="Promote this user to Administrator"
                                >
                                  <ArrowUpRight size={12} />
                                  {isUpdating ? 'Updating...' : 'Promote to Admin'}
                                </button>
                              )}
                            </td>
                          )}
                        </tr>
                      )
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* TAB 3: SaaS RBAC Matrix */}
      {activeTab === 'matrix' && (
        <div className="card" style={{ padding: 24 }}>
          <div style={{ marginBottom: 16 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Lock size={18} color="#c084fc" />
              <h2 style={{ fontSize: 18, fontWeight: 600, margin: 0 }}>SaaS Multi-Tenant RBAC Permissions Matrix</h2>
            </div>
            <p style={{ color: '#94a3b8', fontSize: 13, marginTop: 4, margin: 0 }}>
              Granular access control policies enforced across Sentinel CSPM APIs, cloud infrastructure, and remediation gates.
            </p>
          </div>

          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>SaaS Role</th>
                  <th>Cloud Accounts</th>
                  <th>Discovery & Scans</th>
                  <th>Findings & Alerts</th>
                  <th>Remediation Fixes</th>
                  <th>Policy Exceptions</th>
                  <th>Organization & Team</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>
                    <span style={{ fontWeight: 700, color: '#ef4444' }}>PLATFORM_ADMIN</span>
                  </td>
                  <td style={{ color: '#4ade80' }}>Global Management</td>
                  <td style={{ color: '#4ade80' }}>Global Trigger</td>
                  <td style={{ color: '#4ade80' }}>Full Suppress / Edit</td>
                  <td style={{ color: '#4ade80' }}>Execute & Bypass</td>
                  <td style={{ color: '#4ade80' }}>Approve / Deny</td>
                  <td style={{ color: '#4ade80' }}>All Tenants Control</td>
                </tr>
                <tr>
                  <td>
                    <span style={{ fontWeight: 700, color: '#c4b5fd' }}>ORG_ADMIN</span>
                  </td>
                  <td style={{ color: '#4ade80' }}>Connect / Delete</td>
                  <td style={{ color: '#4ade80' }}>Trigger Scans</td>
                  <td style={{ color: '#4ade80' }}>Manage / Triage</td>
                  <td style={{ color: '#4ade80' }}>Approve & Execute</td>
                  <td style={{ color: '#4ade80' }}>Approve / Deny</td>
                  <td style={{ color: '#4ade80' }}>Invite & Role Admin</td>
                </tr>
                <tr>
                  <td>
                    <span style={{ fontWeight: 700, color: '#38bdf8' }}>SECURITY_ANALYST</span>
                  </td>
                  <td style={{ color: '#94a3b8' }}>View Connected</td>
                  <td style={{ color: '#4ade80' }}>Trigger Scans</td>
                  <td style={{ color: '#4ade80' }}>Full Triage / Assign</td>
                  <td style={{ color: '#94a3b8' }}>Request Fix Only</td>
                  <td style={{ color: '#94a3b8' }}>Request Only</td>
                  <td style={{ color: '#64748b' }}>Read-Only</td>
                </tr>
                <tr>
                  <td>
                    <span style={{ fontWeight: 700, color: '#f59e0b' }}>REMEDIATOR</span>
                  </td>
                  <td style={{ color: '#94a3b8' }}>View Connected</td>
                  <td style={{ color: '#94a3b8' }}>View Scans</td>
                  <td style={{ color: '#4ade80' }}>View & Verify</td>
                  <td style={{ color: '#4ade80' }}>Execute Safe Actions</td>
                  <td style={{ color: '#94a3b8' }}>View Exceptions</td>
                  <td style={{ color: '#64748b' }}>Read-Only</td>
                </tr>
                <tr>
                  <td>
                    <span style={{ fontWeight: 700, color: '#86efac' }}>VIEWER</span>
                  </td>
                  <td style={{ color: '#94a3b8' }}>Read-Only</td>
                  <td style={{ color: '#94a3b8' }}>Read-Only</td>
                  <td style={{ color: '#94a3b8' }}>Read-Only</td>
                  <td style={{ color: '#64748b' }}>Restricted</td>
                  <td style={{ color: '#94a3b8' }}>Read-Only</td>
                  <td style={{ color: '#64748b' }}>Read-Only</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Invite Member Modal */}
      {showInviteModal && (
        <div style={{
          position: 'fixed',
          inset: 0,
          background: 'rgba(0,0,0,0.7)',
          backdropFilter: 'blur(6px)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 1000,
          padding: 16
        }}>
          <div style={{
            background: '#0d131d',
            border: '1px solid rgba(255,255,255,0.12)',
            borderRadius: 16,
            maxWidth: 460,
            width: '100%',
            padding: 24,
            boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.7)'
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <UserPlus size={20} color="#4f8cff" />
                <h3 style={{ margin: 0, fontSize: 18, color: '#ffffff' }}>Invite Organization Member</h3>
              </div>
              <button
                onClick={() => setShowInviteModal(false)}
                style={{ background: 'none', border: 'none', color: '#94a3b8', fontSize: 18, cursor: 'pointer' }}
              >
                ✕
              </button>
            </div>

            {inviteSuccess && (
              <div style={{ padding: 10, borderRadius: 8, background: 'rgba(34,197,94,0.15)', border: '1px solid rgba(34,197,94,0.3)', color: '#86efac', fontSize: 12, marginBottom: 14 }}>
                {inviteSuccess}
              </div>
            )}

            <form onSubmit={handleSendInvite}>
              <div className="form-group" style={{ marginBottom: 14 }}>
                <label className="form-label">Member Email</label>
                <div className="input-wrapper">
                  <Mail size={16} className="input-icon" />
                  <input
                    type="email"
                    className="auth-input"
                    value={inviteEmail}
                    onChange={(e) => setInviteEmail(e.target.value)}
                    placeholder="colleague@company.com"
                    required
                  />
                </div>
              </div>

              <div className="form-group" style={{ marginBottom: 20 }}>
                <label className="form-label">Assigned SaaS Role</label>
                <select
                  value={inviteRole}
                  onChange={(e: any) => setInviteRole(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '8px 12px',
                    borderRadius: 8,
                    background: 'rgba(255,255,255,0.06)',
                    border: '1px solid rgba(255,255,255,0.15)',
                    color: '#ffffff',
                    fontSize: 13,
                    outline: 'none',
                    cursor: 'pointer'
                  }}
                >
                  <option value="ORG_ADMIN" style={{ background: '#0f172a' }}>ORG_ADMIN (Full Org Admin)</option>
                  <option value="SECURITY_ANALYST" style={{ background: '#0f172a' }}>SECURITY_ANALYST (Scan & Finding Triage)</option>
                  <option value="REMEDIATOR" style={{ background: '#0f172a' }}>REMEDIATOR (Execute Fixes)</option>
                  <option value="VIEWER" style={{ background: '#0f172a' }}>VIEWER (Read-Only)</option>
                </select>
              </div>

              <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
                <button
                  type="button"
                  onClick={() => setShowInviteModal(false)}
                  style={{
                    padding: '8px 14px',
                    background: 'transparent',
                    border: '1px solid rgba(255,255,255,0.15)',
                    borderRadius: 8,
                    color: '#94a3b8',
                    cursor: 'pointer'
                  }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={inviteLoading}
                  style={{
                    padding: '8px 16px',
                    background: '#4f8cff',
                    border: 'none',
                    borderRadius: 8,
                    color: '#ffffff',
                    fontWeight: 600,
                    cursor: 'pointer'
                  }}
                >
                  {inviteLoading ? 'Sending...' : 'Send Invitation'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* New Organization Modal */}
      {showNewOrgModal && (
        <div style={{
          position: 'fixed',
          inset: 0,
          background: 'rgba(0,0,0,0.7)',
          backdropFilter: 'blur(6px)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 1000,
          padding: 16
        }}>
          <div style={{
            background: '#0d131d',
            border: '1px solid rgba(255,255,255,0.12)',
            borderRadius: 16,
            maxWidth: 440,
            width: '100%',
            padding: 24,
            boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.7)'
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <Building size={20} color="#4f8cff" />
                <h3 style={{ margin: 0, fontSize: 18, color: '#ffffff' }}>Create New Organization</h3>
              </div>
              <button
                onClick={() => setShowNewOrgModal(false)}
                style={{ background: 'none', border: 'none', color: '#94a3b8', fontSize: 18, cursor: 'pointer' }}
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleCreateOrg}>
              <div className="form-group" style={{ marginBottom: 20 }}>
                <label className="form-label">Organization Name</label>
                <input
                  type="text"
                  className="auth-input"
                  value={newOrgName}
                  onChange={(e) => setNewOrgName(e.target.value)}
                  placeholder="e.g. Acme Corp Cloud Security"
                  required
                />
              </div>

              <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
                <button
                  type="button"
                  onClick={() => setShowNewOrgModal(false)}
                  style={{
                    padding: '8px 14px',
                    background: 'transparent',
                    border: '1px solid rgba(255,255,255,0.15)',
                    borderRadius: 8,
                    color: '#94a3b8',
                    cursor: 'pointer'
                  }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={newOrgLoading}
                  style={{
                    padding: '8px 16px',
                    background: '#10b981',
                    border: 'none',
                    borderRadius: 8,
                    color: '#ffffff',
                    fontWeight: 600,
                    cursor: 'pointer'
                  }}
                >
                  {newOrgLoading ? 'Creating...' : 'Create Organization'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
