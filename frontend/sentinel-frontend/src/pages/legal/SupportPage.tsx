import { useState } from 'react'
import { Link } from 'react-router-dom'
import { LifeBuoy, ArrowLeft, Mail, Clock, MessageSquare, CheckCircle2, ShieldCheck, Terminal } from 'lucide-react'
import { useToast } from '@/components/ui/Toast'
import '@/components/ui/ui.css'

export default function SupportPage() {
  const toast = useToast()
  const [submitted, setSubmitted] = useState(false)
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    subject: 'AWS Scan Issue',
    message: '',
  })

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    setSubmitted(true)
    toast('Support inquiry submitted. Our team will respond shortly.')
  }

  return (
    <div style={{ maxWidth: 880, margin: '0 auto', padding: '2rem 1.5rem', lineHeight: 1.7 }}>
      <div style={{ marginBottom: '1.5rem' }}>
        <Link to="/" className="btn btn--sm" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          <ArrowLeft size={14} /> Back to Home
        </Link>
      </div>

      <div className="page-head" style={{ marginBottom: '2rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
          <LifeBuoy size={28} color="var(--color-accent)" />
          <h1 style={{ margin: 0 }}>Support & Contact Center</h1>
        </div>
        <p className="hint">
          Get assistance with AWS account connection, least-privilege IAM roles, rule configuration, and security remediation.
        </p>
      </div>

      <div className="card" style={{ background: 'rgba(99, 102, 241, 0.05)', borderColor: 'var(--color-accent)', marginBottom: '2rem' }}>
        <strong>Editable Contact Notice:</strong>
        <p style={{ margin: '0.5rem 0 0', fontSize: '0.88rem', color: 'var(--color-text-subtle)' }}>
          Please update the contact placeholders below (e.g. <code>[SUPPORT_EMAIL]</code>, <code>[OFFICE_HOURS]</code>, <code>[SLO_HOURS]</code>) with your organization's support channels.
        </p>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem', marginBottom: '2rem' }}>
        {/* Support Channels */}
        <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <h2 style={{ fontSize: '1.15rem', margin: 0 }}>Support Channels</h2>

          <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12 }}>
            <Mail size={20} color="var(--color-accent)" style={{ flexShrink: 0, marginTop: 3 }} />
            <div>
              <strong>Email Support</strong>
              <div className="mono" style={{ color: 'var(--color-accent)', fontSize: '0.9rem' }}>
                [SUPPORT_EMAIL: support@sentinel-cspm.local]
              </div>
              <div className="hint" style={{ fontSize: '0.82rem' }}>Target Response SLA: <strong>[SLO_HOURS: &lt; 24 business hours]</strong></div>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12 }}>
            <Clock size={20} color="var(--color-accent)" style={{ flexShrink: 0, marginTop: 3 }} />
            <div>
              <strong>Operating Hours</strong>
              <div style={{ fontSize: '0.9rem' }}>
                [OFFICE_HOURS: Monday – Friday, 9:00 AM – 6:00 PM EST]
              </div>
              <div className="hint" style={{ fontSize: '0.82rem' }}>Emergency critical finding response available 24/7</div>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12 }}>
            <Terminal size={20} color="var(--color-accent)" style={{ flexShrink: 0, marginTop: 3 }} />
            <div>
              <strong>Technical Documentation</strong>
              <div style={{ fontSize: '0.88rem' }}>
                Visit our <Link to="/help">In-App Documentation & Help Center</Link> for IAM role setup templates, scanning engine architecture, and troubleshooting guides.
              </div>
            </div>
          </div>
        </section>

        {/* Inquiry Form */}
        <section className="card">
          <h2 style={{ fontSize: '1.15rem', margin: '0 0 1rem' }}>Submit a Support Request</h2>
          {submitted ? (
            <div style={{ padding: '2rem 1rem', textAlign: 'center' }}>
              <CheckCircle2 size={40} color="var(--color-success)" style={{ margin: '0 auto 1rem' }} />
              <h3>Ticket Received</h3>
              <p className="hint" style={{ maxWidth: 360, margin: '0 auto' }}>
                Thank you. Your support ticket has been logged. Our engineering team will review the issue and contact you at <strong>{formData.email}</strong>.
              </p>
              <button
                className="btn btn--sm"
                style={{ marginTop: '1.5rem' }}
                onClick={() => {
                  setSubmitted(false)
                  setFormData({ name: '', email: '', subject: 'AWS Scan Issue', message: '' })
                }}
              >
                Submit another request
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
              <div>
                <label htmlFor="support-name" style={{ display: 'block', fontSize: '0.85rem', marginBottom: 4, fontWeight: 500 }}>
                  Your Name
                </label>
                <input
                  id="support-name"
                  type="text"
                  required
                  placeholder="e.g. Jane Doe"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  style={{ width: '100%' }}
                />
              </div>

              <div>
                <label htmlFor="support-email" style={{ display: 'block', fontSize: '0.85rem', marginBottom: 4, fontWeight: 500 }}>
                  Email Address
                </label>
                <input
                  id="support-email"
                  type="email"
                  required
                  placeholder="jane@company.com"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  style={{ width: '100%' }}
                />
              </div>

              <div>
                <label htmlFor="support-subject" style={{ display: 'block', fontSize: '0.85rem', marginBottom: 4, fontWeight: 500 }}>
                  Inquiry Topic
                </label>
                <select
                  id="support-subject"
                  value={formData.subject}
                  onChange={(e) => setFormData({ ...formData, subject: e.target.value })}
                  style={{ width: '100%' }}
                >
                  <option value="AWS Scan Issue">AWS Cloud Account Scanning</option>
                  <option value="IAM Role Verification">IAM Role & Permissions Guidance</option>
                  <option value="Remediation Execution">Automated Remediation Execution</option>
                  <option value="Policy & Compliance">CIS Benchmark / Policy Question</option>
                  <option value="General Question">General Feedback or Academic Inquiry</option>
                </select>
              </div>

              <div>
                <label htmlFor="support-message" style={{ display: 'block', fontSize: '0.85rem', marginBottom: 4, fontWeight: 500 }}>
                  Description of Issue or Inquiry
                </label>
                <textarea
                  id="support-message"
                  required
                  rows={4}
                  placeholder="Please describe the issue or error encountered..."
                  value={formData.message}
                  onChange={(e) => setFormData({ ...formData, message: e.target.value })}
                  style={{ width: '100%', resize: 'vertical' }}
                />
              </div>

              <button type="submit" className="btn btn--primary" style={{ marginTop: '0.5rem' }}>
                Submit Support Ticket
              </button>
            </form>
          )}
        </section>
      </div>
    </div>
  )
}
