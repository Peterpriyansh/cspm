import React, { FormEvent, useState } from 'react'
import { Link, useNavigate, useLocation } from 'react-router-dom'
import { 
  ShieldCheck, 
  Mail, 
  Lock, 
  Eye, 
  EyeOff, 
  ArrowRight, 
  AlertCircle, 
  ArrowLeft,
  KeyRound
} from 'lucide-react'
import { useAuth } from '@/app/providers/AuthProvider'
import './auth.css'

export default function Login() {
  const navigate = useNavigate()
  const location = useLocation()
  const { login } = useAuth()

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  // Forgot password flow state
  const [showForgotModal, setShowForgotModal] = useState(false)
  const [forgotEmail, setForgotEmail] = useState('')
  const [resetToken, setResetToken] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [forgotStep, setForgotStep] = useState<'request' | 'reset'>('request')
  const [forgotSuccess, setForgotSuccess] = useState('')
  const [forgotError, setForgotError] = useState('')
  const [forgotLoading, setForgotLoading] = useState(false)

  // Redirect target after login
  const from = (location.state as any)?.from?.pathname || '/dashboard'

  async function handleRequestReset(e: FormEvent) {
    e.preventDefault()
    setForgotError('')
    setForgotSuccess('')
    setForgotLoading(true)

    try {
      const res = await fetch('http://localhost:8080/api/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: forgotEmail.trim() }),
      })
      const data = await res.json()
      if (!res.ok) {
        throw new Error(data.message || 'Failed to request password reset')
      }
      setForgotSuccess(data.message || 'Reset token generated')
      if (data.resetToken) {
        setResetToken(data.resetToken)
      }
      setForgotStep('reset')
    } catch (err: any) {
      setForgotError(err.message || 'Error communicating with authentication server')
    } finally {
      setForgotLoading(false)
    }
  }

  async function handleExecuteReset(e: FormEvent) {
    e.preventDefault()
    setForgotError('')
    setForgotSuccess('')
    setForgotLoading(true)

    try {
      const res = await fetch('http://localhost:8080/api/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: resetToken.trim(), newPassword }),
      })
      const data = await res.json()
      if (!res.ok) {
        throw new Error(data.message || 'Failed to reset password')
      }
      setForgotSuccess('Password successfully reset! You can now log in.')
      setTimeout(() => {
        setShowForgotModal(false)
        setPassword(newPassword)
        setEmail(forgotEmail)
      }, 1800)
    } catch (err: any) {
      setForgotError(err.message || 'Failed to reset password')
    } finally {
      setForgotLoading(false)
    }
  }

  async function performLogin(targetEmail: string, targetPass: string) {
    setError('')
    setLoading(true)

    try {
      const response = await fetch('http://localhost:8080/api/auth/login', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          email: targetEmail.trim(),
          password: targetPass,
        }),
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.message || (typeof data === 'string' ? data : 'Invalid email or password.'))
      }

      // Save real user and signed JWT token
      login(data.token, {
        id: data.id,
        name: data.name,
        email: data.email,
        role: data.role || 'USER',
      })

      navigate(from, { replace: true })
    } catch (err: any) {
      const msg = err instanceof Error ? err.message : 'Login failed'
      if (msg.includes('Failed to fetch') || msg.includes('NetworkError')) {
        setError('Cannot connect to backend server at http://localhost:8080. Please ensure the Spring Boot service is running.')
      } else {
        setError(msg)
      }
    } finally {
      setLoading(false)
    }
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (!email || !password) {
      setError('Please enter both email and password.')
      return
    }
    await performLogin(email, password)
  }

  return (
    <div className="auth-container">
      {/* Top Header */}
      <div className="auth-header">
        <Link to="/" className="auth-brand">
          <div className="auth-brand-icon">
            <ShieldCheck size={20} color="#ffffff" />
          </div>
          <span>Sentinel CSPM</span>
        </Link>

        <Link to="/" className="auth-back-link">
          <ArrowLeft size={16} /> Back to Landing Page
        </Link>
      </div>

      {/* Main Glassmorphic Auth Card */}
      <div className="auth-card" style={{ maxWidth: 480 }}>
        <div className="auth-title-box">
          <div style={{ display: 'inline-flex', padding: 12, background: 'rgba(79, 140, 255, 0.15)', borderRadius: 16, marginBottom: 12, border: '1px solid rgba(79, 140, 255, 0.3)' }}>
            <Lock size={32} color="#4f8cff" />
          </div>
          <h1 className="auth-title">Sign In to Sentinel CSPM</h1>
          <p className="auth-subtitle">Enter your credentials to access your cloud security dashboard</p>
        </div>

        {error && (
          <div className="auth-error-banner">
            <AlertCircle size={18} color="#ef5350" style={{ flexShrink: 0 }} />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="auth-form">
          <div className="form-group">
            <label className="form-label">Email Address</label>
            <div className="input-wrapper">
              <Mail size={18} className="input-icon" />
              <input
                type="email"
                className="auth-input"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@company.com"
                required
              />
            </div>
          </div>

          <div className="form-group">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <label className="form-label">Password</label>
              <button
                type="button"
                onClick={() => {
                  setShowForgotModal(true)
                  setForgotStep('request')
                  setForgotError('')
                  setForgotSuccess('')
                  setForgotEmail(email)
                }}
                style={{
                  background: 'none',
                  border: 'none',
                  color: '#818cf8',
                  fontSize: 12,
                  cursor: 'pointer',
                  padding: 0,
                  marginBottom: 6,
                }}
              >
                Forgot password?
              </button>
            </div>
            <div className="input-wrapper">
              <Lock size={18} className="input-icon" />
              <input
                type={showPassword ? 'text' : 'password'}
                className="auth-input"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••••••"
                required
              />
              <button
                type="button"
                className="password-toggle-btn"
                onClick={() => setShowPassword(!showPassword)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </div>

          <button type="submit" className="auth-btn-primary" disabled={loading} style={{ marginTop: 8 }}>
            {loading ? (
              <>Authenticating with PostgreSQL...</>
            ) : (
              <>
                Sign In <ArrowRight size={18} />
              </>
            )}
          </button>
        </form>

        <div className="auth-footer" style={{ marginTop: 24 }}>
          <span>Don't have an account yet?</span>{' '}
          <Link to="/register" className="auth-link">
            Register new account
          </Link>
        </div>
      </div>

      {/* Forgot Password Modal */}
      {showForgotModal && (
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
                <KeyRound size={20} color="#818cf8" />
                <h3 style={{ margin: 0, fontSize: 18, color: '#ffffff' }}>
                  {forgotStep === 'request' ? 'Reset Account Password' : 'Enter New Password'}
                </h3>
              </div>
              <button
                onClick={() => setShowForgotModal(false)}
                style={{ background: 'none', border: 'none', color: '#94a3b8', fontSize: 18, cursor: 'pointer' }}
              >
                ✕
              </button>
            </div>

            {forgotError && (
              <div style={{ padding: 10, borderRadius: 8, background: 'rgba(239,68,68,0.15)', border: '1px solid rgba(239,68,68,0.3)', color: '#fca5a5', fontSize: 12, marginBottom: 14 }}>
                {forgotError}
              </div>
            )}
            {forgotSuccess && (
              <div style={{ padding: 10, borderRadius: 8, background: 'rgba(34,197,94,0.15)', border: '1px solid rgba(34,197,94,0.3)', color: '#86efac', fontSize: 12, marginBottom: 14 }}>
                {forgotSuccess}
              </div>
            )}

            {forgotStep === 'request' ? (
              <form onSubmit={handleRequestReset}>
                <p style={{ fontSize: 13, color: '#94a3b8', marginTop: 0, marginBottom: 16 }}>
                  Enter your registered Sentinel CSPM email address to generate an authenticated reset token.
                </p>
                <div className="form-group" style={{ marginBottom: 16 }}>
                  <label className="form-label">Email Address</label>
                  <div className="input-wrapper">
                    <Mail size={16} className="input-icon" />
                    <input
                      type="email"
                      className="auth-input"
                      value={forgotEmail}
                      onChange={(e) => setForgotEmail(e.target.value)}
                      placeholder="name@company.com"
                      required
                    />
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
                  <button
                    type="button"
                    onClick={() => setShowForgotModal(false)}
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
                    disabled={forgotLoading}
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
                    {forgotLoading ? 'Processing...' : 'Request Token'}
                  </button>
                </div>
              </form>
            ) : (
              <form onSubmit={handleExecuteReset}>
                <p style={{ fontSize: 13, color: '#94a3b8', marginTop: 0, marginBottom: 14 }}>
                  Provide your reset token and your new password (minimum 8 characters).
                </p>
                <div className="form-group" style={{ marginBottom: 12 }}>
                  <label className="form-label">Reset Token</label>
                  <input
                    type="text"
                    className="auth-input"
                    value={resetToken}
                    onChange={(e) => setResetToken(e.target.value)}
                    placeholder="Reset token string"
                    required
                  />
                </div>
                <div className="form-group" style={{ marginBottom: 16 }}>
                  <label className="form-label">New Password</label>
                  <input
                    type="password"
                    className="auth-input"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="••••••••••••"
                    minLength={8}
                    required
                  />
                </div>
                <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
                  <button
                    type="button"
                    onClick={() => setForgotStep('request')}
                    style={{
                      padding: '8px 14px',
                      background: 'transparent',
                      border: '1px solid rgba(255,255,255,0.15)',
                      borderRadius: 8,
                      color: '#94a3b8',
                      cursor: 'pointer'
                    }}
                  >
                    Back
                  </button>
                  <button
                    type="submit"
                    disabled={forgotLoading}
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
                    {forgotLoading ? 'Saving...' : 'Set New Password'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  )
}