import React, { FormEvent, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { 
  ShieldCheck, 
  Mail, 
  Lock, 
  User,
  Eye, 
  EyeOff, 
  ArrowRight, 
  AlertCircle, 
  ArrowLeft,
  CheckCircle2
} from 'lucide-react'
import './auth.css'

export default function Register() {
  const navigate = useNavigate()

  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [loading, setLoading] = useState(false)

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()

    setError('')
    setSuccess('')
    setLoading(true)

    try {
      const response = await fetch('http://localhost:8080/api/auth/register', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim(),
          password,
          role: 'USER',
        }),
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.message || (typeof data === 'string' ? data : 'Registration failed'))
      }

      setSuccess(`Account created successfully for ${email}! Redirecting to sign in...`)
      setTimeout(() => {
        navigate('/login')
      }, 1500)
    } catch (err: any) {
      const msg = err instanceof Error ? err.message : 'Registration failed'
      setError(msg)
    } finally {
      setLoading(false)
    }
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

        <Link to="/login" className="auth-back-link">
          <ArrowLeft size={16} /> Back to Sign In
        </Link>
      </div>

      {/* Main Glassmorphic Auth Card */}
      <div className="auth-card" style={{ maxWidth: 480 }}>
        <div className="auth-title-box">
          <div style={{ display: 'inline-flex', padding: 12, background: 'rgba(79, 140, 255, 0.15)', borderRadius: 16, marginBottom: 12, border: '1px solid rgba(79, 140, 255, 0.3)' }}>
            <User size={32} color="#4f8cff" />
          </div>
          <h1 className="auth-title">Register Security Account</h1>
          <p className="auth-subtitle">Create a PostgreSQL identity account to access the platform</p>
        </div>

        {error && (
          <div className="auth-error-banner">
            <AlertCircle size={18} color="#ef5350" style={{ flexShrink: 0 }} />
            <span>{error}</span>
          </div>
        )}

        {success && (
          <div style={{
            background: 'rgba(34, 197, 94, 0.12)',
            border: '1px solid rgba(34, 197, 94, 0.3)',
            color: '#86efac',
            padding: '12px 16px',
            borderRadius: 8,
            fontSize: '0.9rem',
            marginBottom: 16,
            display: 'flex',
            alignItems: 'center',
            gap: 8
          }}>
            <CheckCircle2 size={18} color="#4ade80" />
            <span>{success}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="auth-form">
          <div className="form-group">
            <label className="form-label">Full Name</label>
            <div className="input-wrapper">
              <User size={18} className="input-icon" />
              <input
                type="text"
                className="auth-input"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Mohit Chaudhary"
                required
              />
            </div>
          </div>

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
            <label className="form-label">Password (min 8 characters)</label>
            <div className="input-wrapper">
              <Lock size={18} className="input-icon" />
              <input
                type={showPassword ? 'text' : 'password'}
                className="auth-input"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••••••"
                minLength={8}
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

          <button type="submit" className="auth-btn-primary" disabled={loading} style={{ marginTop: 16 }}>
            {loading ? (
              <>Registering in PostgreSQL 17...</>
            ) : (
              <>
                Create Account <ArrowRight size={18} />
              </>
            )}
          </button>
        </form>

        <div className="auth-footer" style={{ marginTop: 24 }}>
          <span>Already registered?</span>{' '}
          <Link to="/login" className="auth-link">
            Sign In here
          </Link>
        </div>
      </div>
    </div>
  )
}