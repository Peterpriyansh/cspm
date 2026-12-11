import { Link } from 'react-router-dom'
import { FileText, ArrowLeft, AlertCircle, ShieldAlert } from 'lucide-react'
import '@/components/ui/ui.css'

export default function TermsPage() {
  return (
    <div style={{ maxWidth: 840, margin: '0 auto', padding: '2rem 1.5rem', lineHeight: 1.7 }}>
      <div style={{ marginBottom: '1.5rem' }}>
        <Link to="/" className="btn btn--sm" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          <ArrowLeft size={14} /> Back to Home
        </Link>
      </div>

      <div className="page-head" style={{ marginBottom: '2rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
          <FileText size={28} color="var(--color-accent)" />
          <h1 style={{ margin: 0 }}>Terms of Service</h1>
        </div>
        <p className="hint">
          Effective Date: <strong>[EFFECTIVE_DATE: October 28, 2026]</strong> · Version: <strong>1.0.0</strong>
        </p>
      </div>

      <div className="card" style={{ background: 'rgba(99, 102, 241, 0.05)', borderColor: 'var(--color-accent)', marginBottom: '2rem' }}>
        <strong>Editable Terms Notice:</strong>
        <p style={{ margin: '0.5rem 0 0', fontSize: '0.88rem', color: 'var(--color-text-subtle)' }}>
          Please update bracketed items (e.g. <code>[COMPANY_LEGAL_NAME]</code>, <code>[GOVERNING_JURISDICTION]</code>) with your organization's legal parameters.
        </p>
      </div>

      <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: '1.75rem' }}>
        <div>
          <h2>1. Agreement to Terms</h2>
          <p>
            By accessing or using the Sentinel Cloud Security Posture Management (CSPM) software platform provided by <strong>[COMPANY_LEGAL_NAME: Sentinel Cloud Security Inc.]</strong> ("Company", "we", "us"), you agree to be bound by these Terms of Service. If you do not agree, do not access or use Sentinel CSPM.
          </p>
        </div>

        <div>
          <h2>2. Permitted Cloud Scanning & Authorization</h2>
          <p>
            You represent and warrant that:
          </p>
          <ul>
            <li>You own or possess explicit administrative authorization to connect, scan, and remediate the cloud accounts and AWS infrastructure registered with Sentinel.</li>
            <li>You will maintain least-privilege IAM roles in accordance with the security guidance provided in our documentation.</li>
            <li>You will not utilize Sentinel CSPM to scan third-party cloud environments without express written permission.</li>
          </ul>
        </div>

        <div>
          <h2>3. Automated Remediation Disclaimer & Responsibility</h2>
          <p>
            Sentinel CSPM provides automated and assisted remediation capabilities (including revoking security group ingress rules, enabling S3 Public Access Block, and starting CloudTrail logging).
          </p>
          <div style={{ background: 'rgba(239, 68, 68, 0.05)', borderLeft: '3px solid var(--severity-high)', padding: '0.85rem', borderRadius: 6, margin: '0.75rem 0' }}>
            <strong>Operator Responsibility:</strong> Remediation actions modify live cloud resources in your AWS account. While Sentinel generates an explicit impact preview and requires operator confirmation prior to execution, you are solely responsible for reviewing changes to ensure they do not disrupt critical production services.
          </div>
        </div>

        <div>
          <h2>4. Intellectual Property & Academic Project Notice</h2>
          <p>
            Sentinel CSPM is licensed for evaluation and authorized cloud governance use. This deployment was developed as a production-grade cloud security engineering project. All software rights remain with <strong>[COMPANY_LEGAL_NAME: Sentinel Cloud Security Inc.]</strong> and contributing authors.
          </p>
        </div>

        <div>
          <h2>5. Limitation of Liability</h2>
          <p>
            To the maximum extent permitted by applicable law, Sentinel and its developers shall not be liable for any indirect, incidental, special, consequential, or punitive damages resulting from configuration changes or security incidents affecting connected cloud accounts.
          </p>
        </div>

        <div>
          <h2>6. Governing Law & Dispute Resolution</h2>
          <p>
            These Terms shall be governed by and construed in accordance with the laws of <strong>[GOVERNING_JURISDICTION: State of California, United States]</strong>, without regard to its conflict of law principles.
          </p>
          <div style={{ background: 'rgba(255, 255, 255, 0.02)', padding: '1rem', borderRadius: 6, marginTop: '1rem' }}>
            <div><strong>Legal Inquiries:</strong> [LEGAL_CONTACT_EMAIL: legal@sentinel-cspm.local]</div>
            <div><strong>Company Name:</strong> [COMPANY_LEGAL_NAME: Sentinel Cloud Security Inc.]</div>
            <div><strong>Jurisdiction:</strong> [GOVERNING_JURISDICTION: State of California, United States]</div>
          </div>
        </div>
      </section>
    </div>
  )
}
