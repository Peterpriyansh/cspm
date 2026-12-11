import { useState, useRef, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { ShieldAlert, User, LogOut, ChevronDown, Users, KeyRound } from 'lucide-react'
import { useAuth } from '@/app/providers/AuthProvider'

export function UserMenu() {
  const { user, isAdmin, logout } = useAuth()
  const [open, setOpen] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)
  const navigate = useNavigate()

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  const handleLogout = () => {
    logout()
    navigate('/login')
  }

  if (!user) {
    return null
  }

  const displayName = user.name || 'User'
  const displayEmail = user.email || ''
  const initials = displayName
    .split(' ')
    .map((n) => n[0])
    .join('')
    .toUpperCase()
    .slice(0, 2)

  return (
    <div style={{ position: 'relative' }} ref={menuRef}>
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className="btn"
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 8,
          padding: '4px 10px 4px 6px',
          borderRadius: 24,
          background: isAdmin ? 'rgba(139, 92, 246, 0.12)' : 'rgba(56, 189, 248, 0.12)',
          border: `1px solid ${isAdmin ? 'rgba(139, 92, 246, 0.35)' : 'rgba(56, 189, 248, 0.35)'}`,
          cursor: 'pointer',
        }}
        aria-label="User profile menu"
      >
        <div
          style={{
            width: 28,
            height: 28,
            borderRadius: '50%',
            background: isAdmin ? 'linear-gradient(135deg, #8b5cf6, #6d28d9)' : 'linear-gradient(135deg, #0284c7, #0369a1)',
            color: '#ffffff',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: 12,
            fontWeight: 700,
          }}
        >
          {initials}
        </div>

        <div style={{ textAlign: 'left', lineHeight: 1.2 }}>
          <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--color-text, #ffffff)' }}>
            {displayName}
          </div>
          <div style={{ fontSize: 10, color: isAdmin ? '#c4b5fd' : '#7dd3fc', fontWeight: 600 }}>
            {isAdmin ? '🛡️ ADMIN' : '🛡️ OPERATOR'}
          </div>
        </div>

        <ChevronDown size={14} style={{ color: 'var(--color-text-subtle, #94a3b8)', marginLeft: 2 }} />
      </button>

      {open && (
        <div
          style={{
            position: 'absolute',
            top: 'calc(100% + 8px)',
            right: 0,
            width: 260,
            background: 'var(--color-card, #131722)',
            border: '1px solid var(--color-border, rgba(255, 255, 255, 0.12))',
            borderRadius: 12,
            boxShadow: '0 12px 32px rgba(0, 0, 0, 0.5)',
            zIndex: 100,
            padding: 14,
          }}
        >
          {/* Real User Profile Box */}
          <div style={{ paddingBottom: 12, borderBottom: '1px solid rgba(255, 255, 255, 0.08)', marginBottom: 10 }}>
            <div style={{ fontWeight: 600, fontSize: 14, color: '#ffffff' }}>{displayName}</div>
            <div style={{ fontSize: 12, color: 'var(--color-text-subtle, #94a3b8)', marginTop: 2, fontFamily: 'monospace' }}>{displayEmail}</div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 8 }}>
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 4,
                  fontSize: 11,
                  fontWeight: 700,
                  padding: '2px 8px',
                  borderRadius: 12,
                  background: isAdmin ? 'rgba(139, 92, 246, 0.2)' : 'rgba(56, 189, 248, 0.2)',
                  color: isAdmin ? '#c4b5fd' : '#7dd3fc',
                  border: `1px solid ${isAdmin ? 'rgba(139, 92, 246, 0.4)' : 'rgba(56, 189, 248, 0.4)'}`,
                }}
              >
                {isAdmin ? <ShieldAlert size={12} /> : <User size={12} />}
                {isAdmin ? 'ADMINISTRATOR' : 'SECURITY OPERATOR (Active Scanner)'}
              </span>
            </div>
            <div style={{ fontSize: 11, color: '#64748b', marginTop: 6 }}>
              PostgreSQL User ID: #{user.id}
            </div>
          </div>

          {/* Users & Organizations Navigation */}
          <div style={{ marginBottom: 8 }}>
            <button
              type="button"
              onClick={() => {
                setOpen(false)
                navigate('/users')
              }}
              style={{
                width: '100%',
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                padding: '8px 10px',
                fontSize: 12,
                borderRadius: 6,
                background: 'rgba(99, 102, 241, 0.08)',
                border: '1px solid rgba(99, 102, 241, 0.2)',
                color: '#a5b4fc',
                cursor: 'pointer',
                textAlign: 'left',
              }}
            >
              <Users size={14} color="#818cf8" />
              Manage Users & Organizations
            </button>
          </div>

          {/* Sign Out / Switch User */}
          <button
            type="button"
            onClick={handleLogout}
            style={{
              width: '100%',
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              padding: '8px 10px',
              fontSize: 12,
              borderRadius: 6,
              background: 'rgba(239, 68, 68, 0.1)',
              border: '1px solid rgba(239, 68, 68, 0.2)',
              color: '#f87171',
              cursor: 'pointer',
            }}
          >
            <LogOut size={14} />
            Sign Out / Switch Account
          </button>
        </div>
      )}
    </div>
  )
}
