import { Link } from 'react-router-dom'
import { ShieldCheck, ArrowLeft, Lock, Eye, Server, RefreshCw } from 'lucide-react'
import '@/components/ui/ui.css'

export default function PrivacyPage() {
  return (
    <div style={{ maxWidth: 840, margin: '0 auto', padding: '2rem 1.5rem', lineHeight: 1.7 }}>
      <div style={{ marginBottom: '1.5rem' }}>
        <Link to="/" className="btn btn--sm" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          <ArrowLeft size={14} /> Back to Home
        </Link>
      </div>

      <div className="page-head" style={{ marginBottom: '2rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
          <ShieldCheck size={28} color="var(--color-accent)" />
          <h1 style={{ margin: 0 }}>Privacy Policy</h1>
        </div>
        <p className="hint">
          Effective Date: <strong>[EFFECTIVE_DATE: October 28, 2026]</strong> · Last Updated: <strong>[LAST_UPDATED: October 28, 2026]</strong>
        </p>
      </div>

      <div className="card" style={{ background: 'rgba(99, 102, 241, 0.05)', borderColor: 'var(--color-accent)', marginBottom: '2rem' }}>
        <strong>Editable Legal Notice:</strong>
        <p style={{ margin: '0.5rem 0 0', fontSize: '0.88rem', color: 'var(--color-text-subtle)' }}>
          Please update the placeholder fields marked in brackets (e.g. <code>[ORGANIZATION_NAME]</code>, <code>[CONTACT_EMAIL]</code>) with your specific institutional or corporate details prior to production release.
        </p>
      </div>

      <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: '1.75rem' }}>
        <div>
          <h2>1. Introduction</h2>
          <p>
            Welcome to <strong>[ORGANIZATION_NAME: Sentinel Cloud Security]</strong> ("we", "our", or "us"). We respect your privacy and are committed to protecting the metadata and configuration data processed through our Cloud Security Posture Management (CSPM) platform.
          </p>
        </div>

        <div>
          <h2>2. Scope of Data Processed</h2>
          <p>
            Sentinel CSPM evaluates cloud infrastructure configurations against industry security benchmarks. We process the following categories of information:
          </p>
          <ul>
            <li><strong>Account & Registration Details:</strong> Name, work email address, and hashed authentication credentials.</li>
            <li><strong>Cloud Metadata:</strong> AWS Account IDs, IAM Role ARNs, resource identifiers (e.g., S3 bucket names, EC2 security group IDs, CloudTrail trail names), and resource configuration schemas.</li>
            <li><strong>Security Findings & Audit Logs:</strong> Misconfiguration evaluations, risk severity ratings, remediation actions, actor timestamps, and client IP addresses for tamper-evident auditing.</li>
          </ul>
          <p style={{ background: 'rgba(255, 255, 255, 0.02)', padding: '0.75rem', borderRadius: 6, borderLeft: '3px solid var(--color-accent)' }}>
            <strong>Important Zero-Data Guarantee:</strong> Sentinel CSPM accesses only cloud resource metadata. Our read-only scanning engine does <em>not</em> read, download, or index customer payload data, S3 object contents, database records, or application code.
          </p>
        </div>

        <div>
          <h2>3. How We Use Information</h2>
          <p>Data collected by Sentinel is utilized solely to:</p>
          <ul>
            <li>Detect cloud security misconfigurations and compute compliance benchmark scores.</li>
            <li>Execute authorized, operator-confirmed automated remediations (e.g. enabling S3 Public Access Block).</li>
            <li>Maintain non-repudiable audit logs of all configuration changes and user logins.</li>
            <li>Ensure tenant isolation so that no user or organization can view another tenant's cloud infrastructure.</li>
          </ul>
        </div>

        <div>
          <h2>4. Data Retention and Tenant Isolation</h2>
          <p>
            All cloud resource records, findings, and scan histories are stored in dedicated tenant-isolated PostgreSQL tables with strict role-based access controls. Data is retained for the duration of the active subscription or until deleted by the account administrator.
          </p>
        </div>

        <div>
          <h2>5. Your Privacy Rights & Contact Information</h2>
          <p>
            Depending on your jurisdiction (e.g., GDPR, CCPA/CPRA), you may have rights to access, export, or delete your personal account data. For privacy inquiries or data subject requests, please contact:
          </p>
          <div style={{ background: 'rgba(255, 255, 255, 0.02)', padding: '1rem', borderRadius: 6 }}>
            <div><strong>Organization:</strong> [ORGANIZATION_NAME: Sentinel Cloud Security Project]</div>
            <div><strong>Privacy Contact:</strong> [CONTACT_EMAIL: privacy@sentinel-cspm.local]</div>
            <div><strong>Data Protection Officer:</strong> [DATA_PROTECTION_OFFICER: Security Operations Lead]</div>
            <div><strong>Mailing Address:</strong> [MAILING_ADDRESS: 100 Innovation Way, Tech Campus, Suite 400]</div>
          </div>
        </div>
      </section>
    </div>
  )
}
