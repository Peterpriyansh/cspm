import React, { useState, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { getDashboard } from '@/services/dashboardService'
import {
  ShieldCheck,
  ShieldAlert,
  Shield,
  ArrowRight,
  Sparkles,
  Zap,
  Server,
  Network,
  CheckCircle2,
  Lock,
  Cpu,
  Database,
  Globe,
  Terminal,
  ChevronDown,
  ChevronUp,
  Code2,
  Copy,
  Check,
  Layers,
  FileText,
  BarChart3,
  Sliders,
  AlertTriangle,
  Play,
  Activity,
  DollarSign,
  TrendingUp,
  Coins,
  ShieldX,
  HardDrive,
  RefreshCw
} from 'lucide-react'
import './landing.css'

// ==========================================
// 1. SAMPLE SECURITY RULES FOR SANDBOX
// ==========================================
interface RuleConfig {
  id: string
  name: string
  provider: string
  service: string
  severity: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW'
  scorePenalty: number
  config: string
  explanation: string
  remediationCli: string
  remediationTf: string
  terminalLogs: string[]
}

const SAMPLE_CONFIGS: RuleConfig[] = [
  {
    id: 'CSPM-EC2-001',
    name: 'EC2 Open SSH Inbound (0.0.0.0/0)',
    provider: 'AWS',
    service: 'EC2',
    severity: 'CRITICAL',
    scorePenalty: -25,
    config: `{
  "resourceType": "EC2_INSTANCE",
  "resourceId": "i-09ab8271fe9941a2b",
  "securityGroups": [
    {
      "groupName": "web-public-sg",
      "ingressRules": [
        { "protocol": "tcp", "fromPort": 22, "toPort": 22, "cidr": "0.0.0.0/0" }
      ]
    }
  ]
}`,
    explanation: 'Inbound SSH access on TCP port 22 is exposed to the entire public internet (0.0.0.0/0). Attackers can launch automated brute-force attacks and exploit SSH service vulnerabilities.',
    remediationCli: `aws ec2 revoke-security-group-ingress --group-id sg-09ab827 --protocol tcp --port 22 --cidr 0.0.0.0/0`,
    remediationTf: `resource "aws_security_group_rule" "allow_ssh_bastion" {
  type              = "ingress"
  from_port         = 22
  to_port           = 22
  protocol          = "tcp"
  cidr_blocks       = ["10.0.0.0/16"] # Restricted to internal VPC
  security_group_id = aws_security_group.web.id
}`,
    terminalLogs: [
      '[SENTINEL ENGINE] Handshaking with AWS STS via AssumeRole (Tenant: Org-102)...',
      '[STS SUCCESS] Acquired temporary session token (Expiration: 3600s).',
      '[PATCH DISPATCH] aws ec2 revoke-security-group-ingress --group-id sg-09ab827 --protocol tcp --port 22 --cidr 0.0.0.0/0',
      '[AWS EC2 API] 200 OK — Inbound rule 0.0.0.0/0:22 successfully revoked.',
      '[POST-SCAN EVALUATION] Re-evaluating Rule CSPM-EC2-001 on target resource...',
      '[COMPLIANT] Ingress check passed. Finding marked as RESOLVED.',
      '[POSTURE UPDATE] +25 points restored to Cloud Posture Score!'
    ]
  },
  {
    id: 'CSPM-S3-002',
    name: 'S3 Bucket Public Read Access & Unencrypted',
    provider: 'AWS',
    service: 'S3',
    severity: 'HIGH',
    scorePenalty: -18,
    config: `{
  "resourceType": "S3_BUCKET",
  "resourceId": "customer-pii-data-prod",
  "publicAccessBlock": {
    "blockPublicAcls": false,
    "ignorePublicAcls": false,
    "blockPublicPolicy": false
  },
  "serverSideEncryption": null
}`,
    explanation: 'Storage bucket hosting sensitive customer records lacks Server-Side Encryption (SSE-KMS) and has public ACL blocks disabled, exposing objects to accidental public data breaches.',
    remediationCli: `aws s3api put-public-access-block --bucket customer-pii-data-prod --public-access-block-configuration BlockPublicAcls=true,IgnorePublicAcls=true,BlockPublicPolicy=true,RestrictPublicBuckets=true`,
    remediationTf: `resource "aws_s3_bucket_public_access_block" "pii_block" {
  bucket = aws_s3_bucket.customer_data.id

  block_public_acls       = true
  block_public_policy     = true
  ignore_public_acls      = true
  restrict_public_buckets = true
}`,
    terminalLogs: [
      '[SENTINEL ENGINE] Invoking S3 Control Service via least-privilege role...',
      '[STS SUCCESS] Ephemeral token valid.',
      '[PATCH DISPATCH] aws s3api put-public-access-block --bucket customer-pii-data-prod --public-access-block-configuration ...',
      '[AWS S3 API] 200 OK — PublicAccessBlock configuration applied.',
      '[ENCRYPTION AT REST] Enabling default SSE-S3 AES-256 encryption...',
      '[COMPLIANT] Bucket customer-pii-data-prod is now PRIVATE and ENCRYPTED.',
      '[POSTURE UPDATE] +18 points restored to Cloud Posture Score!'
    ]
  },
  {
    id: 'CSPM-IAM-003',
    name: 'IAM Admin Role with Wildcard Action:*',
    provider: 'AWS',
    service: 'IAM',
    severity: 'CRITICAL',
    scorePenalty: -22,
    config: `{
  "resourceType": "IAM_ROLE",
  "roleName": "LambdaExecutionRole-Prod",
  "policyDocument": {
    "Statement": [
      {
        "Effect": "Allow",
        "Action": "*",
        "Resource": "*"
      }
    ]
  }
}`,
    explanation: 'Over-privileged IAM role grants unrestricted administrative capabilities to a serverless function, allowing full privilege escalation and arbitrary cloud resource mutation.',
    remediationCli: `aws iam detach-role-policy --role-name LambdaExecutionRole-Prod --policy-arn arn:aws:iam::aws:policy/AdministratorAccess`,
    remediationTf: `resource "aws_iam_role_policy_attachment" "lambda_least_privilege" {
  role       = aws_iam_role.lambda.name
  policy_arn = "arn:aws:iam::aws:policy/service-role/AWSLambdaBasicExecutionRole"
}`,
    terminalLogs: [
      '[SENTINEL ENGINE] Evaluating IAM permission boundary...',
      '[PATCH DISPATCH] aws iam detach-role-policy --role-name LambdaExecutionRole-Prod --policy-arn arn:aws:iam::aws:policy/AdministratorAccess',
      '[AWS IAM API] 200 OK — Wildcard AdministratorAccess policy detached.',
      '[POLICY SYNTHESIS] Attaching scoped AWSLambdaBasicExecutionRole...',
      '[COMPLIANT] Least-privilege boundary verified. Wildcard Action:* eliminated.',
      '[POSTURE UPDATE] +22 points restored to Cloud Posture Score!'
    ]
  },
  {
    id: 'CSPM-RDS-004',
    name: 'RDS Instance Publicly Accessible',
    provider: 'AWS',
    service: 'RDS',
    severity: 'MEDIUM',
    scorePenalty: -12,
    config: `{
  "resourceType": "RDS_DB_INSTANCE",
  "dbInstanceIdentifier": "postgres-prod-db",
  "publiclyAccessible": true,
  "storageEncrypted": true
}`,
    explanation: 'Database instance parameter publiclyAccessible is set to true, making the database endpoint DNS resolvable and reachable from external public IP networks.',
    remediationCli: `aws rds modify-db-instance --db-instance-identifier postgres-prod-db --no-publicly-accessible --apply-immediately`,
    remediationTf: `resource "aws_db_instance" "prod" {
  allocated_storage   = 50
  engine              = "postgres"
  publicly_accessible = false # Enforce internal private subnet placement
}`,
    terminalLogs: [
      '[SENTINEL ENGINE] Modifying RDS network topology placement...',
      '[PATCH DISPATCH] aws rds modify-db-instance --db-instance-identifier postgres-prod-db --no-publicly-accessible --apply-immediately',
      '[AWS RDS API] 200 OK — Instance parameter updated to publiclyAccessible=false.',
      '[NETWORK ISOLATION] Endpoint is now restricted strictly to private VPC subnets.',
      '[COMPLIANT] Finding marked as RESOLVED.',
      '[POSTURE UPDATE] +12 points restored to Cloud Posture Score!'
    ]
  },
  {
    id: 'CSPM-EBS-005',
    name: 'Unencrypted EBS Volume Attached to EC2',
    provider: 'AWS',
    service: 'EBS',
    severity: 'HIGH',
    scorePenalty: -15,
    config: `{
  "resourceType": "EBS_VOLUME",
  "volumeId": "vol-08f391bc442a",
  "encrypted": false,
  "kmsKeyId": null
}`,
    explanation: 'Attached block storage volume storing application state is unencrypted at rest, violating data confidentiality baselines.',
    remediationCli: `aws ec2 copy-snapshot --source-region us-east-1 --source-snapshot-id snap-091a --encrypted --kms-key-id default`,
    remediationTf: `resource "aws_ebs_volume" "secure_vol" {
  availability_zone = "us-east-1a"
  size              = 100
  encrypted         = true
  kms_key_id        = aws_kms_key.storage_key.arn
}`,
    terminalLogs: [
      '[SENTINEL ENGINE] Checking AWS EBS encryption default policy...',
      '[PATCH DISPATCH] aws ec2 enable-ebs-encryption-by-default --region us-east-1',
      '[AWS EC2 API] 200 OK — Default EBS KMS encryption enforced in region.',
      '[COMPLIANT] Volume policy verified.',
      '[POSTURE UPDATE] +15 points restored to Cloud Posture Score!'
    ]
  }
]

// ==========================================
// 2. TOPOLOGY GRAPH NODES DATA
// ==========================================
interface TopologyNodeData {
  id: string
  title: string
  subtitle: string
  type: 'danger' | 'defense' | 'neutral'
  icon: 'globe' | 'shield' | 'server' | 'database' | 'lock'
  description: string
  cwe: string
  cisRule: string
  fixSnippet: string
}

const TOPOLOGY_NODES: Record<string, TopologyNodeData> = {
  internet: {
    id: 'internet',
    title: 'Public Internet',
    subtitle: 'CIDR 0.0.0.0/0',
    type: 'neutral',
    icon: 'globe',
    description: 'External untrusted traffic traversing the internet. Automated crawlers, Shodan bots, and vulnerability scanners constantly sweep open IP ranges.',
    cwe: 'N/A (External Boundary)',
    cisRule: 'CIS AWS 5.2 — Restrict Public Ingress',
    fixSnippet: '# Block all direct exposure at the perimeter security group'
  },
  bunker: {
    id: 'bunker',
    title: 'BunkerWeb OSS WAF',
    subtitle: 'Zero-Cost Defense Shield',
    type: 'defense',
    icon: 'shield',
    description: 'Self-hosted open-source Web Application Firewall with OWASP Core Rule Set (CRS v4). Protects perimeter traffic at $0/month with zero AWS WAF billings.',
    cwe: 'Mitigates CWE-89 (SQLi), CWE-79 (XSS)',
    cisRule: 'Defense-in-Depth Layer 7 Protection',
    fixSnippet: 'docker run -d --name bunkerweb -p 80:80 -p 443:443 bunkerity/bunkerweb:latest'
  },
  sg: {
    id: 'sg',
    title: 'Public Security Group',
    subtitle: 'sg-web-public (Port 22 Open)',
    type: 'danger',
    icon: 'lock',
    description: 'Security group rule allowing TCP Port 22 SSH from 0.0.0.0/0. Highly dangerous exposure enabling dictionary and brute-force attacks directly on host credentials.',
    cwe: 'CWE-284: Improper Access Control',
    cisRule: 'CIS AWS Benchmark 5.2 (Critical)',
    fixSnippet: 'aws ec2 revoke-security-group-ingress --group-id sg-web-public --protocol tcp --port 22 --cidr 0.0.0.0/0'
  },
  ec2: {
    id: 'ec2',
    title: 'Production EC2 Instance',
    subtitle: 'i-09ab8271fe9941a2b',
    type: 'danger',
    icon: 'server',
    description: 'Virtual machine instance running in a public subnet with IMDSv1 enabled and SSH open to the internet. Prone to SSRF token theft and credential harvesting.',
    cwe: 'CWE-918: Server-Side Request Forgery',
    cisRule: 'CIS AWS Benchmark 2.1.1 (High)',
    fixSnippet: 'aws ec2 modify-instance-metadata-options --instance-id i-09ab8271fe9941a2b --http-tokens required --http-put-response-hop-limit 1'
  },
  iam: {
    id: 'iam',
    title: 'Over-privileged IAM Role',
    subtitle: 'LambdaAdminRole (Action: *)',
    type: 'danger',
    icon: 'lock',
    description: 'IAM execution role attached with Action: * wildcard permissions. If an attacker gains execution on the instance, they inherit full AWS administrative capabilities.',
    cwe: 'CWE-250: Execution with Unnecessary Privileges',
    cisRule: 'CIS AWS Benchmark 1.16 (Critical)',
    fixSnippet: 'aws iam detach-role-policy --role-name LambdaAdminRole --policy-arn arn:aws:iam::aws:policy/AdministratorAccess'
  },
  s3: {
    id: 's3',
    title: 'Customer Data Lake',
    subtitle: 's3://customer-pii-vault',
    type: 'danger',
    icon: 'database',
    description: 'Storage bucket lacking S3 Public Access Block and Server-Side Encryption. Compromised IAM role can exfiltrate customer records directly.',
    cwe: 'CWE-311: Missing Encryption of Sensitive Data',
    cisRule: 'CIS AWS Benchmark 2.1.2 & 2.1.5',
    fixSnippet: 'aws s3api put-public-access-block --bucket customer-pii-vault --public-access-block-configuration BlockPublicAcls=true,IgnorePublicAcls=true,BlockPublicPolicy=true,RestrictPublicBuckets=true'
  }
}

export default function LandingPage() {
  const navigate = useNavigate()

  // ----------------------------------------------------
  // FEATURE 1 STATE: Interactive Posture Score Simulator
  // ----------------------------------------------------
  const [toggleSsh, setToggleSsh] = useState(false)
  const [toggleS3, setToggleS3] = useState(false)
  const [toggleIam, setToggleIam] = useState(false)
  const [toggleImds, setToggleImds] = useState(false)
  const [toggleLog, setToggleLog] = useState(false)

  // Calculate live posture score dynamically
  const simulatedScore = 
    (toggleSsh ? 25 : 0) +
    (toggleS3 ? 18 : 0) +
    (toggleIam ? 22 : 0) +
    (toggleImds ? 20 : 0) +
    (toggleLog ? 15 : 0)

  // SVG Gauge Math (radius = 80, circ = 2 * PI * 80 ≈ 502.65)
  const gaugeCircumference = 502.65
  const strokeDashoffset = gaugeCircumference - (simulatedScore / 100) * gaugeCircumference

  // ----------------------------------------------------
  // FEATURE 2 STATE: Topology Node Inspector
  // ----------------------------------------------------
  const [selectedNodeKey, setSelectedNodeKey] = useState<string>('ec2')
  const selectedNode = TOPOLOGY_NODES[selectedNodeKey]

  // ----------------------------------------------------
  // FEATURE 3 STATE: Zero-Cost Stack Cost Calculator
  // ----------------------------------------------------
  const [scaleTier, setScaleTier] = useState<'startup' | 'enterprise'>('startup')

  // ----------------------------------------------------
  // FEATURE 4 STATE: Rule Evaluator & Simulated Terminal
  // ----------------------------------------------------
  const [selectedRuleIndex, setSelectedRuleIndex] = useState(0)
  const [isEvaluating, setIsEvaluating] = useState(false)
  const [evaluationResult, setEvaluationResult] = useState<RuleConfig | null>(SAMPLE_CONFIGS[0])
  const [evalTime, setEvalTime] = useState<number | null>(14)
  const [copiedScript, setCopiedScript] = useState(false)
  const [scriptType, setScriptType] = useState<'cli' | 'tf'>('cli')

  // Terminal Auto-Fix Simulator State
  const [isSimulatingFix, setIsSimulatingFix] = useState(false)
  const [terminalLines, setTerminalLines] = useState<string[]>([])
  const [fixCompleted, setFixCompleted] = useState(false)

  // ----------------------------------------------------
  // FEATURE 5 STATE: Console Showcase Tabs
  // ----------------------------------------------------
  const [activeTab, setActiveTab] = useState<'overview' | 'findings' | 'graph' | 'compliance'>('overview')

  // ----------------------------------------------------
  // FAQ Accordion State
  // ----------------------------------------------------
  const [openFaq, setOpenFaq] = useState<number | null>(0)

  const activeRule = SAMPLE_CONFIGS[selectedRuleIndex]
  const token = typeof window !== 'undefined' ? localStorage.getItem('cspm_token') : null

  const activeAccountId = typeof window !== 'undefined' ? localStorage.getItem('cspm_selected_account_id') : null

  const { data: liveDashboard } = useQuery({
    queryKey: ['landing-live-dashboard', activeAccountId],
    queryFn: () => getDashboard(undefined, activeAccountId),
    enabled: !!token,
    staleTime: 60000,
  })

  // Handlers
  function handleRunScan() {
    setIsEvaluating(true)
    setEvaluationResult(null)
    setFixCompleted(false)
    setTerminalLines([])
    const start = performance.now()
    setTimeout(() => {
      const elapsed = Math.round(performance.now() - start + 8)
      setEvalTime(elapsed)
      setEvaluationResult(activeRule)
      setIsEvaluating(false)
    }, 600)
  }

  function handleSimulateFix() {
    if (!evaluationResult) return
    setIsSimulatingFix(true)
    setFixCompleted(false)
    setTerminalLines(['[SENTINEL AGENTLESS ENGINE] Dispatching verified remediation handler...'])

    const logs = evaluationResult.terminalLogs
    logs.forEach((line, index) => {
      setTimeout(() => {
        setTerminalLines((prev) => [...prev, line])
        if (index === logs.length - 1) {
          setIsSimulatingFix(false)
          setFixCompleted(true)
        }
      }, (index + 1) * 450)
    })
  }

  function handleCopyScript(text: string) {
    navigator.clipboard.writeText(text)
    setCopiedScript(true)
    setTimeout(() => setCopiedScript(false), 2000)
  }

  return (
    <div className="landing-container">
      {/* ==========================================
          TOP NAVIGATION BAR
          ========================================== */}
      <nav className="landing-nav">
        <Link to="/" className="landing-logo">
          <div className="landing-logo-icon">
            <ShieldCheck size={22} color="#ffffff" />
          </div>
          <span>Sentinel CSPM</span>
        </Link>

        <ul className="landing-nav-links">
          <li><a href="#simulator">Posture Simulator</a></li>
          <li><a href="#topology">Attack Topology</a></li>
          <li><a href="#zero-cost">Zero-Cost Stack</a></li>
          <li><a href="#scanner">Rule Evaluator</a></li>
          <li><a href="#features">Capabilities</a></li>
          <li><a href="#faq">FAQ</a></li>
        </ul>

        <div className="landing-nav-actions">
          {token ? (
            <Link to="/dashboard" className="landing-btn-primary">
              Console Dashboard <ArrowRight size={16} />
            </Link>
          ) : (
            <>
              <Link to="/login" className="landing-btn-secondary">
                Sign In
              </Link>
              <Link to="/register" className="landing-btn-primary">
                Get Started <ArrowRight size={16} />
              </Link>
            </>
          )}
        </div>
      </nav>

      {/* ==========================================
          HERO SECTION
          ========================================== */}
      <section className="hero-section">
        <div className="hero-content">
          <div className="hero-badge">
            <span className="pulse-dot"></span>
            <span>Sentinel CSPM Engine • Spring Boot 3.x & PostgreSQL 17</span>
          </div>

          <h1 className="hero-title">
            Know your cloud's security posture. <br />
            <span className="text-gradient">Act before risk becomes impact.</span>
          </h1>

          <p className="hero-subtitle">
            Evidence-backed AWS security posture management across EC2, S3, IAM, EBS, RDS, and CloudTrail. Evaluate multi-account configurations against CIS benchmarks, model attack paths, and apply verified 1-click remediations.
          </p>

          <div className="hero-ctas">
            <button className="landing-btn-primary" onClick={() => navigate(token ? '/dashboard' : '/register')}>
              Launch Security Console <ArrowRight size={18} />
            </button>
            <a href="#simulator" className="landing-btn-secondary">
              <Zap size={18} color="#f59e0b" /> Interactive Posture Simulator
            </a>
          </div>

          <div className="hero-stats">
            <div className="stat-item">
              <h4>6 Services</h4>
              <p>Live AWS Ingestion</p>
            </div>
            <div className="stat-item">
              <h4>&lt;15ms</h4>
              <p>Rule Evaluation Speed</p>
            </div>
            <div className="stat-item">
              <h4>100% Real</h4>
              <p>Evidence-Backed Data</p>
            </div>
            <div className="stat-item">
              <h4>$0 / mo</h4>
              <p>Zero-Cost WAF & SIEM</p>
            </div>
          </div>
        </div>

        {/* Hero Visual Card */}
        <div className="glass-card hero-visual-card">
          {liveDashboard && liveDashboard.accounts > 0 ? (
            <>
              <div className="hero-visual-header">
                <div className="window-dots">
                  <span className="dot dot-red"></span>
                  <span className="dot dot-yellow"></span>
                  <span className="dot dot-green"></span>
                </div>
                <span style={{ fontSize: '0.8rem', color: '#10b981', fontFamily: 'monospace', fontWeight: 600 }}>
                  AWS // LIVE POSTURE CONNECTED ({liveDashboard.accounts} ACCOUNT{liveDashboard.accounts > 1 ? 'S' : ''})
                </span>
              </div>

              <div className="visual-metric-grid">
                <div className="metric-box">
                  <div className="metric-box-title">Security Posture Score</div>
                  <div className="metric-box-val" style={{ color: liveDashboard.score > 80 ? '#10b981' : liveDashboard.score > 50 ? '#f59e0b' : '#ef4444' }}>
                    {liveDashboard.score} <span style={{ fontSize: '0.9rem', color: '#64748b' }}>/ 100</span>
                  </div>
                  <div style={{ fontSize: '0.75rem', color: '#64748b', marginTop: 4 }}>
                    Last scan: {liveDashboard.lastScan}
                  </div>
                </div>

                <div className="metric-box">
                  <div className="metric-box-title">Discovered Assets</div>
                  <div className="metric-box-val">{liveDashboard.totalAssets}</div>
                  <div style={{ fontSize: '0.75rem', color: '#64748b', marginTop: 4 }}>
                    Live Inventory Persisted
                  </div>
                </div>

                <div className="metric-box">
                  <div className="metric-box-title">Open Security Findings</div>
                  <div className="metric-box-val" style={{ color: liveDashboard.openFindings > 0 ? '#ef4444' : '#10b981' }}>
                    {liveDashboard.openFindings}
                  </div>
                  <div style={{ fontSize: '0.75rem', color: '#ef4444', marginTop: 4 }}>
                    {liveDashboard.counts.CRITICAL} Critical • {liveDashboard.counts.HIGH} High
                  </div>
                </div>

                <div className="metric-box">
                  <div className="metric-box-title">CIS Benchmark Alignment</div>
                  <div className="metric-box-val" style={{ color: '#60a5fa' }}>{liveDashboard.compliance}%</div>
                  <div style={{ fontSize: '0.75rem', color: '#64748b', marginTop: 4 }}>
                    CIS AWS Foundations
                  </div>
                </div>
              </div>

              {liveDashboard.criticalFindings.length > 0 ? (
                <div className="threat-ticker">
                  <div className="threat-ticker-text">
                    <ShieldAlert size={16} />
                    <span>Active finding on <strong>{liveDashboard.criticalFindings[0].resource}</strong> ({liveDashboard.criticalFindings[0].rule})</span>
                  </div>
                  <button 
                    onClick={() => navigate('/remediation')} 
                    style={{ background: 'none', border: 'none', color: '#60a5fa', cursor: 'pointer', fontSize: '0.8rem', fontWeight: 600 }}
                  >
                    Remediate →
                  </button>
                </div>
              ) : (
                <div className="threat-ticker" style={{ borderColor: 'rgba(16,185,129,0.3)', background: 'rgba(16,185,129,0.08)' }}>
                  <div className="threat-ticker-text" style={{ color: '#10b981' }}>
                    <CheckCircle2 size={16} />
                    <span>All discovered cloud resources currently meet baseline security policies.</span>
                  </div>
                  <button 
                    onClick={() => navigate('/scans')} 
                    style={{ background: 'none', border: 'none', color: '#10b981', cursor: 'pointer', fontSize: '0.8rem', fontWeight: 600 }}
                  >
                    Run Scan →
                  </button>
                </div>
              )}
            </>
          ) : (
            <>
              <div className="hero-visual-header">
                <div className="window-dots">
                  <span className="dot dot-red"></span>
                  <span className="dot dot-yellow"></span>
                  <span className="dot dot-green"></span>
                </div>
                <span style={{ fontSize: '0.8rem', color: '#60a5fa', fontFamily: 'monospace', fontWeight: 600 }}>
                  SENTINEL ENGINE // ARCHITECTURE OVERVIEW
                </span>
              </div>

              <div style={{ padding: '0.5rem 0', textAlign: 'left' }}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.8rem' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', background: 'rgba(255,255,255,0.04)', padding: '10px 14px', borderRadius: 10, border: '1px solid rgba(255,255,255,0.06)' }}>
                    <ShieldCheck size={22} color="#60a5fa" />
                    <div style={{ flex: 1 }}>
                      <div style={{ fontSize: '0.85rem', fontWeight: 600, color: '#ffffff' }}>1. Cross-Account AssumeRole Gateway</div>
                      <div style={{ fontSize: '0.75rem', color: '#94a3b8' }}>AWS STS AssumeRole with unique external ID & temporary credentials</div>
                    </div>
                    <span style={{ fontSize: '0.7rem', padding: '2px 8px', borderRadius: 4, background: 'rgba(59,130,246,0.15)', color: '#60a5fa', fontWeight: 700 }}>STS</span>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', background: 'rgba(255,255,255,0.04)', padding: '10px 14px', borderRadius: 10, border: '1px solid rgba(255,255,255,0.06)' }}>
                    <Server size={22} color="#10b981" />
                    <div style={{ flex: 1 }}>
                      <div style={{ fontSize: '0.85rem', fontWeight: 600, color: '#ffffff' }}>2. Live Multi-Service Discovery</div>
                      <div style={{ fontSize: '0.75rem', color: '#94a3b8' }}>Agentless collection: EC2, S3, IAM, CloudTrail, EBS, RDS</div>
                    </div>
                    <span style={{ fontSize: '0.7rem', padding: '2px 8px', borderRadius: 4, background: 'rgba(16,185,129,0.15)', color: '#10b981', fontWeight: 700 }}>SDK 2.x</span>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', background: 'rgba(255,255,255,0.04)', padding: '10px 14px', borderRadius: 10, border: '1px solid rgba(255,255,255,0.06)' }}>
                    <Zap size={22} color="#f59e0b" />
                    <div style={{ flex: 1 }}>
                      <div style={{ fontSize: '0.85rem', fontWeight: 600, color: '#ffffff' }}>3. Evidence-Backed Rule Evaluator</div>
                      <div style={{ fontSize: '0.75rem', color: '#94a3b8' }}>Deterministic CIS benchmark verification & finding lifecycle auto-reopen</div>
                    </div>
                    <span style={{ fontSize: '0.7rem', padding: '2px 8px', borderRadius: 4, background: 'rgba(245,158,11,0.15)', color: '#f59e0b', fontWeight: 700 }}>RULES</span>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', background: 'rgba(255,255,255,0.04)', padding: '10px 14px', borderRadius: 10, border: '1px solid rgba(255,255,255,0.06)' }}>
                    <Database size={22} color="#8b5cf6" />
                    <div style={{ flex: 1 }}>
                      <div style={{ fontSize: '0.85rem', fontWeight: 600, color: '#ffffff' }}>4. Tenant Isolation & PostgreSQL 17</div>
                      <div style={{ fontSize: '0.75rem', color: '#94a3b8' }}>Zero synthetic metrics; real snapshots, audit logs, and reports</div>
                    </div>
                    <span style={{ fontSize: '0.7rem', padding: '2px 8px', borderRadius: 4, background: 'rgba(139,92,246,0.15)', color: '#8b5cf6', fontWeight: 700 }}>SQL</span>
                  </div>
                </div>

                <div className="threat-ticker" style={{ marginTop: '1rem' }}>
                  <div className="threat-ticker-text">
                    <Sparkles size={16} />
                    <span>Ready to scan: Register an account and connect your AWS account.</span>
                  </div>
                  <button 
                    onClick={() => navigate('/register')} 
                    style={{ background: 'none', border: 'none', color: '#60a5fa', cursor: 'pointer', fontSize: '0.8rem', fontWeight: 600 }}
                  >
                    Get Started →
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      </section>

      {/* Tech Stack Banner */}
      <div style={{ borderTop: '1px solid rgba(255,255,255,0.06)', borderBottom: '1px solid rgba(255,255,255,0.06)', background: 'rgba(10,14,22,0.6)' }}>
        <div className="landing-section" style={{ padding: '1.8rem 2.5rem' }}>
          <p style={{ textAlign: 'center', fontSize: '0.82rem', color: '#64748b', fontWeight: 700, textTransform: 'uppercase', letterSpacing: 1.2, marginBottom: '1.2rem' }}>
            ENGINEERED WITH PRODUCTION-GRADE CLOUD ARCHITECTURES
          </p>
          <div className="tech-stack-row">
            <div className="tech-tag"><Cpu size={18} color="#10b981" /> Java 21 & Spring Boot 3.x</div>
            <div className="tech-tag"><Code2 size={18} color="#60a5fa" /> React 18 & TypeScript</div>
            <div className="tech-tag"><Database size={18} color="#8b5cf6" /> PostgreSQL 17 Persistence</div>
            <div className="tech-tag"><ShieldCheck size={18} color="#f59e0b" /> AWS SDK 2.x STS AssumeRole</div>
            <div className="tech-tag"><BarChart3 size={18} color="#38bdf8" /> CIS AWS Benchmark v2.0</div>
            <div className="tech-tag"><Lock size={18} color="#ec4899" /> BunkerWeb & Kong OSS WAF</div>
          </div>
        </div>
      </div>

      {/* ==========================================================================
          FEATURE 1: INTERACTIVE POSTURE SCORE SIMULATOR
          ========================================================================== */}
      <section id="simulator" className="landing-section">
        <div className="section-header">
          <span className="section-tag">Interactive Risk Calculus</span>
          <h2 className="section-title">Why Does a Posture Score Drop to 0/100?</h2>
          <p className="section-description">
            A score of 0/100 does not mean zero issues—it represents extreme cloud danger where cumulative Critical and High vulnerabilities overwhelm infrastructure defenses. Toggle real-world security hardening controls below to watch posture restore to 100/100.
          </p>
        </div>

        <div className="simulator-wrapper">
          {/* Left: Interactive Radial Gauge */}
          <div className="gauge-panel">
            <div className="gauge-svg-container">
              <svg className="gauge-svg" viewBox="0 0 200 200">
                <circle
                  className="gauge-bg-circle"
                  cx="100"
                  cy="100"
                  r="80"
                />
                <circle
                  className="gauge-progress-circle"
                  cx="100"
                  cy="100"
                  r="80"
                  stroke={
                    simulatedScore >= 80 ? '#10b981' :
                    simulatedScore >= 50 ? '#f59e0b' : '#ef4444'
                  }
                  strokeDasharray={gaugeCircumference}
                  strokeDashoffset={strokeDashoffset}
                />
              </svg>
              <div className="gauge-center-text">
                <span 
                  className="gauge-score-number"
                  style={{
                    color: simulatedScore >= 80 ? '#10b981' :
                           simulatedScore >= 50 ? '#f59e0b' : '#ef4444'
                  }}
                >
                  {simulatedScore}
                </span>
                <span className="gauge-score-label">Posture Score</span>
              </div>
            </div>

            <div style={{ marginTop: '0.5rem' }}>
              <span 
                style={{ 
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  padding: '4px 12px',
                  borderRadius: 999,
                  fontSize: '0.82rem',
                  fontWeight: 700,
                  background: simulatedScore >= 80 ? 'rgba(16,185,129,0.15)' :
                              simulatedScore >= 50 ? 'rgba(245,158,11,0.15)' : 'rgba(239,68,68,0.15)',
                  color: simulatedScore >= 80 ? '#10b981' :
                         simulatedScore >= 50 ? '#f59e0b' : '#ef4444',
                  border: `1px solid ${simulatedScore >= 80 ? '#10b981' : simulatedScore >= 50 ? '#f59e0b' : '#ef4444'}`
                }}
              >
                {simulatedScore === 100 && 'HARDENED ENTERPRISE (100%)'}
                {simulatedScore >= 80 && simulatedScore < 100 && 'SECURE POSTURE (LOW RISK)'}
                {simulatedScore >= 50 && simulatedScore < 80 && 'MODERATE RISK (EXPOSURES REMAIN)'}
                {simulatedScore < 50 && 'CRITICAL EXPOSURE (ACTIVE ATTACK PATHS)'}
              </span>
            </div>

            <p style={{ fontSize: '0.82rem', color: '#94a3b8', marginTop: '1rem', maxWidth: 280 }}>
              {simulatedScore === 0 ? (
                'All 5 major misconfigurations are open. Attackers can pivot from public SSH into unencrypted data lakes.'
              ) : simulatedScore === 100 ? (
                'All attack surfaces sealed. Perimeter hardened, identities restricted, storage encrypted, audit logs active.'
              ) : (
                `Currently mitigates ${simulatedScore}% of common attack paths. ${100 - simulatedScore} deduction points remaining.`
              )}
            </p>

            <button 
              onClick={() => {
                const newState = simulatedScore < 50
                setToggleSsh(newState)
                setToggleS3(newState)
                setToggleIam(newState)
                setToggleImds(newState)
                setToggleLog(newState)
              }}
              className="landing-btn-secondary"
              style={{ marginTop: '1.25rem', fontSize: '0.82rem', padding: '0.45rem 1rem' }}
            >
              <RefreshCw size={14} /> {simulatedScore < 50 ? 'Apply All 5 Fixes (+100 Pts)' : 'Reset to Unhardened (0 Pts)'}
            </button>
          </div>

          {/* Right: Interactive Security Levers */}
          <div className="simulator-toggles-list">
            <h4 style={{ color: '#ffffff', margin: '0 0 0.5rem 0', fontSize: '1.05rem', display: 'flex', alignItems: 'center', gap: 8 }}>
              <Sliders size={18} color="#60a5fa" /> Cloud Hardening Switchboard
            </h4>
            <p style={{ color: '#94a3b8', fontSize: '0.86rem', margin: '0 0 1rem 0' }}>
              Flip controls to apply security baselines and observe score changes in real time:
            </p>

            {/* Switch 1: Close SSH */}
            <div 
              className={`simulator-toggle-item ${toggleSsh ? 'active' : ''}`}
              onClick={() => setToggleSsh(!toggleSsh)}
            >
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span style={{ fontSize: '0.92rem', fontWeight: 600, color: '#ffffff' }}>Revoke Public SSH (0.0.0.0/0:22)</span>
                  <span style={{ fontSize: '0.72rem', padding: '1px 6px', borderRadius: 4, background: 'rgba(239,68,68,0.2)', color: '#ef4444', fontWeight: 700 }}>CRITICAL</span>
                </div>
                <div style={{ fontSize: '0.78rem', color: '#94a3b8', marginTop: 3 }}>
                  Removes Internet-wide TCP port 22 access from perimeter security groups.
                </div>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <span style={{ fontSize: '0.82rem', fontWeight: 700, color: toggleSsh ? '#10b981' : '#64748b' }}>+25 pts</span>
                <div className={`toggle-switch-ui ${toggleSsh ? 'on' : ''}`}>
                  <div className="toggle-switch-knob"></div>
                </div>
              </div>
            </div>

            {/* Switch 2: S3 Block Public Access */}
            <div 
              className={`simulator-toggle-item ${toggleS3 ? 'active' : ''}`}
              onClick={() => setToggleS3(!toggleS3)}
            >
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span style={{ fontSize: '0.92rem', fontWeight: 600, color: '#ffffff' }}>S3 Block Public Access & KMS</span>
                  <span style={{ fontSize: '0.72rem', padding: '1px 6px', borderRadius: 4, background: 'rgba(245,158,11,0.2)', color: '#f59e0b', fontWeight: 700 }}>HIGH</span>
                </div>
                <div style={{ fontSize: '0.78rem', color: '#94a3b8', marginTop: 3 }}>
                  Enforces S3 PublicAccessBlock on buckets and mandates AES-256 / KMS at rest.
                </div>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <span style={{ fontSize: '0.82rem', fontWeight: 700, color: toggleS3 ? '#10b981' : '#64748b' }}>+18 pts</span>
                <div className={`toggle-switch-ui ${toggleS3 ? 'on' : ''}`}>
                  <div className="toggle-switch-knob"></div>
                </div>
              </div>
            </div>

            {/* Switch 3: Least Privilege IAM */}
            <div 
              className={`simulator-toggle-item ${toggleIam ? 'active' : ''}`}
              onClick={() => setToggleIam(!toggleIam)}
            >
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span style={{ fontSize: '0.92rem', fontWeight: 600, color: '#ffffff' }}>Least-Privilege IAM (No Wildcards)</span>
                  <span style={{ fontSize: '0.72rem', padding: '1px 6px', borderRadius: 4, background: 'rgba(239,68,68,0.2)', color: '#ef4444', fontWeight: 700 }}>CRITICAL</span>
                </div>
                <div style={{ fontSize: '0.78rem', color: '#94a3b8', marginTop: 3 }}>
                  Eliminates Action: * administrative policies from application roles.
                </div>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <span style={{ fontSize: '0.82rem', fontWeight: 700, color: toggleIam ? '#10b981' : '#64748b' }}>+22 pts</span>
                <div className={`toggle-switch-ui ${toggleIam ? 'on' : ''}`}>
                  <div className="toggle-switch-knob"></div>
                </div>
              </div>
            </div>

            {/* Switch 4: IMDSv2 Enforced */}
            <div 
              className={`simulator-toggle-item ${toggleImds ? 'active' : ''}`}
              onClick={() => setToggleImds(!toggleImds)}
            >
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span style={{ fontSize: '0.92rem', fontWeight: 600, color: '#ffffff' }}>Enforce EC2 IMDSv2 (Anti-SSRF)</span>
                  <span style={{ fontSize: '0.72rem', padding: '1px 6px', borderRadius: 4, background: 'rgba(245,158,11,0.2)', color: '#f59e0b', fontWeight: 700 }}>HIGH</span>
                </div>
                <div style={{ fontSize: '0.78rem', color: '#94a3b8', marginTop: 3 }}>
                  Requires session token headers for instance metadata, defeating SSRF credential theft.
                </div>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <span style={{ fontSize: '0.82rem', fontWeight: 700, color: toggleImds ? '#10b981' : '#64748b' }}>+20 pts</span>
                <div className={`toggle-switch-ui ${toggleImds ? 'on' : ''}`}>
                  <div className="toggle-switch-knob"></div>
                </div>
              </div>
            </div>

            {/* Switch 5: CloudTrail Logging */}
            <div 
              className={`simulator-toggle-item ${toggleLog ? 'active' : ''}`}
              onClick={() => setToggleLog(!toggleLog)}
            >
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span style={{ fontSize: '0.92rem', fontWeight: 600, color: '#ffffff' }}>CloudTrail Management Events (Free Tier)</span>
                  <span style={{ fontSize: '0.72rem', padding: '1px 6px', borderRadius: 4, background: 'rgba(59,130,246,0.2)', color: '#60a5fa', fontWeight: 700 }}>MEDIUM</span>
                </div>
                <div style={{ fontSize: '0.78rem', color: '#94a3b8', marginTop: 3 }}>
                  Enables 90-day AWS audit trail logging with Wazuh OSS SIEM ingestion at $0 cost.
                </div>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <span style={{ fontSize: '0.82rem', fontWeight: 700, color: toggleLog ? '#10b981' : '#64748b' }}>+15 pts</span>
                <div className={`toggle-switch-ui ${toggleLog ? 'on' : ''}`}>
                  <div className="toggle-switch-knob"></div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ==========================================================================
          FEATURE 2: INTERACTIVE ATTACK PATH & TOPOLOGY VISUALIZER
          ========================================================================== */}
      <section id="topology" className="landing-section">
        <div className="section-header">
          <span className="section-tag">Topology & Blast Radius</span>
          <h2 className="section-title">Interactive Cloud Attack Path Explorer</h2>
          <p className="section-description">
            Click any node in the architecture below to trace attacker pivot vectors, inspect exposed assets, and view immediate remediation scripts.
          </p>
        </div>

        <div className="topology-container">
          {/* Left Canvas with interactive nodes */}
          <div className="topology-canvas">
            <div style={{ padding: '0.85rem 1.25rem', borderBottom: '1px solid rgba(255,255,255,0.08)', background: '#0b1019', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.82rem', color: '#94a3b8' }}>
                <Network size={16} color="#60a5fa" />
                <span>AWS VPC: vpc-07e819b (10.0.0.0/16) // Live Threat Mapping</span>
              </div>
              <span style={{ fontSize: '0.72rem', background: 'rgba(239,68,68,0.2)', color: '#ef4444', padding: '2px 8px', borderRadius: 4, fontWeight: 700 }}>
                CRITICAL ATTACK PATH DETECTED
              </span>
            </div>

            <div className="topology-nodes-grid">
              {/* Row 1: External Vector & Zero-Cost Defense */}
              <div className="topology-row">
                <div 
                  className={`topology-node ${selectedNodeKey === 'internet' ? 'selected' : ''}`}
                  onClick={() => setSelectedNodeKey('internet')}
                >
                  <div className="topology-node-icon" style={{ background: 'rgba(59,130,246,0.15)', color: '#60a5fa' }}>
                    <Globe size={20} />
                  </div>
                  <div>
                    <div style={{ fontSize: '0.85rem', fontWeight: 700, color: '#ffffff' }}>Public Internet</div>
                    <div style={{ fontSize: '0.72rem', color: '#94a3b8' }}>0.0.0.0/0 Vector</div>
                  </div>
                </div>

                <div 
                  className={`topology-node defense ${selectedNodeKey === 'bunker' ? 'selected' : ''}`}
                  onClick={() => setSelectedNodeKey('bunker')}
                >
                  <div className="topology-node-icon" style={{ background: 'rgba(16,185,129,0.2)', color: '#10b981' }}>
                    <Shield size={20} />
                  </div>
                  <div>
                    <div style={{ fontSize: '0.85rem', fontWeight: 700, color: '#10b981' }}>BunkerWeb WAF</div>
                    <div style={{ fontSize: '0.72rem', color: '#34d399' }}>Free OSS Shield ($0)</div>
                  </div>
                </div>
              </div>

              {/* Row 2: Ingress Security Group & Compute */}
              <div className="topology-row">
                <div 
                  className={`topology-node danger ${selectedNodeKey === 'sg' ? 'selected' : ''}`}
                  onClick={() => setSelectedNodeKey('sg')}
                >
                  <div className="topology-node-icon" style={{ background: 'rgba(239,68,68,0.2)', color: '#ef4444' }}>
                    <Lock size={20} />
                  </div>
                  <div>
                    <div style={{ fontSize: '0.85rem', fontWeight: 700, color: '#ffffff' }}>Security Group</div>
                    <div style={{ fontSize: '0.72rem', color: '#ef4444' }}>Port 22 SSH Open</div>
                  </div>
                </div>

                <div 
                  className={`topology-node danger ${selectedNodeKey === 'ec2' ? 'selected' : ''}`}
                  onClick={() => setSelectedNodeKey('ec2')}
                >
                  <div className="topology-node-icon" style={{ background: 'rgba(239,68,68,0.2)', color: '#ef4444' }}>
                    <Server size={20} />
                  </div>
                  <div>
                    <div style={{ fontSize: '0.85rem', fontWeight: 700, color: '#ffffff' }}>EC2 Web Host</div>
                    <div style={{ fontSize: '0.72rem', color: '#ef4444' }}>IMDSv1 Exposed</div>
                  </div>
                </div>
              </div>

              {/* Row 3: IAM Role & S3 Bucket */}
              <div className="topology-row">
                <div 
                  className={`topology-node danger ${selectedNodeKey === 'iam' ? 'selected' : ''}`}
                  onClick={() => setSelectedNodeKey('iam')}
                >
                  <div className="topology-node-icon" style={{ background: 'rgba(239,68,68,0.2)', color: '#ef4444' }}>
                    <Cpu size={20} />
                  </div>
                  <div>
                    <div style={{ fontSize: '0.85rem', fontWeight: 700, color: '#ffffff' }}>IAM AssumeRole</div>
                    <div style={{ fontSize: '0.72rem', color: '#ef4444' }}>Wildcard Action:*</div>
                  </div>
                </div>

                <div 
                  className={`topology-node danger ${selectedNodeKey === 's3' ? 'selected' : ''}`}
                  onClick={() => setSelectedNodeKey('s3')}
                >
                  <div className="topology-node-icon" style={{ background: 'rgba(239,68,68,0.2)', color: '#ef4444' }}>
                    <Database size={20} />
                  </div>
                  <div>
                    <div style={{ fontSize: '0.85rem', fontWeight: 700, color: '#ffffff' }}>S3 Data Lake</div>
                    <div style={{ fontSize: '0.72rem', color: '#ef4444' }}>Public & Unencrypted</div>
                  </div>
                </div>
              </div>
            </div>

            <div style={{ padding: '0.65rem 1.25rem', background: '#080c13', borderTop: '1px solid rgba(255,255,255,0.06)', fontSize: '0.78rem', color: '#64748b', display: 'flex', justifyContent: 'space-between' }}>
              <span>Click any node to reveal vulnerability details & Terraform patch.</span>
              <span style={{ color: '#10b981' }}>● Sentinel Blast Radius Engine Active</span>
            </div>
          </div>

          {/* Right Inspector Box */}
          <div className="topology-inspector">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '1.25rem' }}>
              <div>
                <span style={{ fontSize: '0.75rem', textTransform: 'uppercase', color: '#64748b', fontWeight: 700, letterSpacing: 0.5 }}>
                  Selected Asset Telemetry
                </span>
                <h3 style={{ margin: '4px 0 2px', color: '#ffffff', fontSize: '1.2rem' }}>
                  {selectedNode.title}
                </h3>
                <span style={{ fontSize: '0.8rem', color: '#94a3b8', fontFamily: 'monospace' }}>
                  {selectedNode.subtitle}
                </span>
              </div>

              <span 
                style={{ 
                  fontSize: '0.75rem',
                  fontWeight: 700,
                  padding: '3px 8px',
                  borderRadius: 6,
                  background: selectedNode.type === 'danger' ? 'rgba(239,68,68,0.2)' :
                              selectedNode.type === 'defense' ? 'rgba(16,185,129,0.2)' : 'rgba(59,130,246,0.2)',
                  color: selectedNode.type === 'danger' ? '#ef4444' :
                         selectedNode.type === 'defense' ? '#10b981' : '#60a5fa'
                }}
              >
                {selectedNode.type === 'danger' ? 'VULNERABLE NODE' :
                 selectedNode.type === 'defense' ? 'ZERO-COST SHIELD' : 'PERIMETER EDGE'}
              </span>
            </div>

            <div style={{ marginBottom: '1.25rem', flexGrow: 1 }}>
              <p style={{ fontSize: '0.88rem', color: '#cbd5e1', lineHeight: 1.6, margin: '0 0 1rem 0' }}>
                {selectedNode.description}
              </p>

              <div style={{ background: 'rgba(255,255,255,0.03)', padding: '0.85rem 1rem', borderRadius: 8, border: '1px solid rgba(255,255,255,0.06)', display: 'flex', flexDirection: 'column', gap: 6 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem' }}>
                  <span style={{ color: '#64748b' }}>CWE Mapping:</span>
                  <span style={{ color: '#ffffff', fontWeight: 600 }}>{selectedNode.cwe}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem' }}>
                  <span style={{ color: '#64748b' }}>CIS Benchmark:</span>
                  <span style={{ color: '#60a5fa', fontWeight: 600 }}>{selectedNode.cisRule}</span>
                </div>
              </div>
            </div>

            <div>
              <span style={{ fontSize: '0.78rem', textTransform: 'uppercase', color: '#64748b', fontWeight: 700, display: 'block', marginBottom: 6 }}>
                Immediate Remediation Patch:
              </span>
              <pre className="scanner-code-block" style={{ margin: 0, fontSize: '0.78rem', color: '#34d399' }}>
                {selectedNode.fixSnippet}
              </pre>
            </div>
          </div>
        </div>
      </section>

      {/* ==========================================================================
          FEATURE 3: ZERO-COST ENTERPRISE DEFENSE STACK SHOWCASE
          ========================================================================== */}
      <section id="zero-cost" className="landing-section">
        <div className="section-header">
          <span className="section-tag">Zero-Cost Cloud Defense</span>
          <h2 className="section-title">Enterprise WAF, API Gateway & SIEM at $0 Cost</h2>
          <p className="section-description">
            Expensive proprietary cloud services like AWS WAF and API Gateway add hundreds of dollars per month to infrastructure bills. Sentinel CSPM supports proven open-source alternatives that deliver equal security at zero software cost.
          </p>
        </div>

        <div className="zero-cost-grid">
          {/* Card 1: BunkerWeb */}
          <div className="glass-card zero-cost-card">
            <div>
              <div className="cost-savings-pill">
                <Coins size={14} /> Saves ~$45 - $300 / mo
              </div>
              <h3 style={{ color: '#ffffff', fontSize: '1.25rem', margin: '0 0 0.5rem 0' }}>
                BunkerWeb vs AWS WAF
              </h3>
              <p style={{ color: '#94a3b8', fontSize: '0.88rem', lineHeight: 1.6, margin: '0 0 1.25rem 0' }}>
                AWS WAF charges $5.00/ACL + $1.00/rule/month plus request fees. BunkerWeb is a free, self-hosted next-gen WAF powered by NGINX and the full OWASP Core Rule Set (CRS v4).
              </p>

              <div style={{ background: 'rgba(255,255,255,0.03)', padding: '0.85rem', borderRadius: 8, border: '1px solid rgba(255,255,255,0.06)', marginBottom: '1.25rem' }}>
                <div style={{ fontSize: '0.8rem', color: '#10b981', fontWeight: 600, display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4 }}>
                  <CheckCircle2 size={14} /> 100% Free & Open Source
                </div>
                <div style={{ fontSize: '0.78rem', color: '#94a3b8' }}>
                  Docker, Swarm, and Kubernetes native. Automated Let's Encrypt SSL, anti-bot captcha, bad-crawler blacklists, and rate-limiting.
                </div>
              </div>
            </div>

            <pre className="scanner-code-block" style={{ fontSize: '0.75rem', margin: 0 }}>
{`# 1-line deployment with Docker
docker run -d --name bunkerweb \\
  -p 80:80 -p 443:443 \\
  -e MULTISITE=yes \\
  bunkerity/bunkerweb:latest`}
            </pre>
          </div>

          {/* Card 2: Kong OSS + Coraza */}
          <div className="glass-card zero-cost-card">
            <div>
              <div className="cost-savings-pill">
                <Coins size={14} /> Saves ~$70 - $450 / mo
              </div>
              <h3 style={{ color: '#ffffff', fontSize: '1.25rem', margin: '0 0 0.5rem 0' }}>
                Kong OSS + Coraza vs API Gateway
              </h3>
              <p style={{ color: '#94a3b8', fontSize: '0.88rem', lineHeight: 1.6, margin: '0 0 1.25rem 0' }}>
                AWS API Gateway charges $3.50 per million calls. Kong Gateway Open-Source delivers enterprise-grade reverse proxying, JWT verification, and rate limiting with zero per-request licensing.
              </p>

              <div style={{ background: 'rgba(255,255,255,0.03)', padding: '0.85rem', borderRadius: 8, border: '1px solid rgba(255,255,255,0.06)', marginBottom: '1.25rem' }}>
                <div style={{ fontSize: '0.8rem', color: '#10b981', fontWeight: 600, display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4 }}>
                  <CheckCircle2 size={14} /> Coraza WAF Go Engine Plugin
                </div>
                <div style={{ fontSize: '0.78rem', color: '#94a3b8' }}>
                  Blazing sub-millisecond latency. Embeds OWASP CRS directly at the proxy layer before traffic reaches Spring Boot or Node backends.
                </div>
              </div>
            </div>

            <pre className="scanner-code-block" style={{ fontSize: '0.75rem', margin: 0 }}>
{`# Start Kong OSS with Coraza
docker run -d --name kong-gateway \\
  -e KONG_DATABASE=off \\
  -e KONG_DECLARATIVE_CONFIG=/kong.yml \\
  -p 8000:8000 -p 8443:8443 kong:latest`}
            </pre>
          </div>

          {/* Card 3: CloudTrail Free + Wazuh */}
          <div className="glass-card zero-cost-card">
            <div>
              <div className="cost-savings-pill">
                <Coins size={14} /> Saves ~$120 - $800 / mo
              </div>
              <h3 style={{ color: '#ffffff', fontSize: '1.25rem', margin: '0 0 0.5rem 0' }}>
                Free CloudTrail + Wazuh SIEM
              </h3>
              <p style={{ color: '#94a3b8', fontSize: '0.88rem', lineHeight: 1.6, margin: '0 0 1.25rem 0' }}>
                AWS CloudTrail management events are 100% FREE for the first trail. Wazuh OSS SIEM ingests, indexes, and alerts on AWS audit events without SaaS log indexing charges.
              </p>

              <div style={{ background: 'rgba(255,255,255,0.03)', padding: '0.85rem', borderRadius: 8, border: '1px solid rgba(255,255,255,0.06)', marginBottom: '1.25rem' }}>
                <div style={{ fontSize: '0.8rem', color: '#10b981', fontWeight: 600, display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4 }}>
                  <CheckCircle2 size={14} /> Zero Cloud Logging Ingestion Fees
                </div>
                <div style={{ fontSize: '0.78rem', color: '#94a3b8' }}>
                  Full CIS AWS Foundations compliance, MITRE ATT&CK correlation, and automated incident alerting directly into Slack or Sentinel.
                </div>
              </div>
            </div>

            <pre className="scanner-code-block" style={{ fontSize: '0.75rem', margin: 0 }}>
{`# Enable CloudTrail Free Management Events
aws cloudtrail create-trail \\
  --name sentinel-free-audit-trail \\
  --s3-bucket-name sentinel-audit-lake \\
  --include-global-service-events`}
            </pre>
          </div>
        </div>

        {/* Cost Savings Calculator Banner */}
        <div className="calc-banner">
          <div>
            <h4 style={{ color: '#ffffff', margin: '0 0 4px 0', fontSize: '1.2rem', display: 'flex', alignItems: 'center', gap: 8 }}>
              <DollarSign size={20} color="#10b981" /> Annual Cloud Bill Reduction Calculator
            </h4>
            <p style={{ color: '#94a3b8', margin: 0, fontSize: '0.9rem' }}>
              Switching from AWS proprietary security services to Sentinel's recommended open-source stack saves:
            </p>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '1.5rem', flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', background: 'rgba(0,0,0,0.3)', padding: 4, borderRadius: 8, border: '1px solid rgba(255,255,255,0.08)' }}>
              <button 
                onClick={() => setScaleTier('startup')}
                style={{
                  background: scaleTier === 'startup' ? '#10b981' : 'transparent',
                  color: scaleTier === 'startup' ? '#ffffff' : '#94a3b8',
                  border: 'none',
                  padding: '6px 14px',
                  borderRadius: 6,
                  fontSize: '0.82rem',
                  fontWeight: 600,
                  cursor: 'pointer'
                }}
              >
                Small Team (5 Accounts)
              </button>
              <button 
                onClick={() => setScaleTier('enterprise')}
                style={{
                  background: scaleTier === 'enterprise' ? '#10b981' : 'transparent',
                  color: scaleTier === 'enterprise' ? '#ffffff' : '#94a3b8',
                  border: 'none',
                  padding: '6px 14px',
                  borderRadius: 6,
                  fontSize: '0.82rem',
                  fontWeight: 600,
                  cursor: 'pointer'
                }}
              >
                Growth Org (25 Accounts)
              </button>
            </div>

            <div style={{ textAlign: 'right' }}>
              <div style={{ fontSize: '1.75rem', fontWeight: 800, color: '#10b981' }}>
                {scaleTier === 'startup' ? '$4,080 / yr' : '$19,200 / yr'}
              </div>
              <span style={{ fontSize: '0.75rem', color: '#94a3b8' }}>100% saved in recurring cloud spend</span>
            </div>
          </div>
        </div>
      </section>

      {/* ==========================================================================
          FEATURE 4: INTERACTIVE RULE EVALUATOR & ANIMATED TERMINAL
          ========================================================================== */}
      <section id="scanner" className="landing-section">
        <div className="section-header">
          <span className="section-tag">Interactive Sandbox</span>
          <h2 className="section-title">Test the Spring Boot Rule Evaluator</h2>
          <p className="section-description">
            Select a cloud configuration below to trigger real-time rule parsing, threat scoring, and simulated 1-click remediation execution.
          </p>
        </div>

        <div className="glass-card scanner-container">
          <div className="scanner-controls">
            <div>
              <label className="scanner-label">Select Resource Configuration Rule:</label>
              <select
                className="scanner-select"
                value={selectedRuleIndex}
                onChange={(e) => {
                  const idx = Number(e.target.value)
                  setSelectedRuleIndex(idx)
                  setEvaluationResult(SAMPLE_CONFIGS[idx])
                  setFixCompleted(false)
                  setTerminalLines([])
                }}
              >
                {SAMPLE_CONFIGS.map((item, idx) => (
                  <option key={item.id} value={idx}>
                    [{item.id}] {item.name}
                  </option>
                ))}
              </select>

              <div style={{ marginTop: '1.25rem' }}>
                <span className="scanner-label">Input Resource Config (JSON Ingestion):</span>
                <pre className="scanner-code-block" style={{ maxHeight: 220 }}>
                  {activeRule.config}
                </pre>
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
              <div>
                <span className="scanner-label">Target Evaluation Details:</span>
                <div style={{ background: 'rgba(20,29,44,0.8)', padding: '1rem', borderRadius: 10, border: '1px solid rgba(255,255,255,0.08)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                    <span style={{ fontSize: '0.85rem', color: '#94a3b8' }}>Rule Identifier:</span>
                    <span style={{ fontFamily: 'monospace', fontWeight: 700, color: '#60a5fa' }}>{activeRule.id}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                    <span style={{ fontSize: '0.85rem', color: '#94a3b8' }}>Provider & Service:</span>
                    <span style={{ fontSize: '0.85rem', color: '#ffffff', fontWeight: 600 }}>{activeRule.provider} • {activeRule.service}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontSize: '0.85rem', color: '#94a3b8' }}>Configured Severity:</span>
                    <span 
                      style={{ 
                        fontSize: '0.78rem',
                        fontWeight: 700,
                        padding: '2px 8px',
                        borderRadius: 4,
                        backgroundColor: activeRule.severity === 'CRITICAL' ? 'rgba(239,68,68,0.2)' : 'rgba(245,158,11,0.2)',
                        color: activeRule.severity === 'CRITICAL' ? '#ef4444' : '#f59e0b',
                        border: `1px solid ${activeRule.severity === 'CRITICAL' ? '#ef4444' : '#f59e0b'}`
                      }}
                    >
                      {activeRule.severity}
                    </span>
                  </div>
                </div>

                <div style={{ marginTop: '1.5rem', display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <button 
                    className="landing-btn-primary" 
                    style={{ width: '100%', justifyContent: 'center', padding: '0.85rem' }}
                    onClick={handleRunScan}
                    disabled={isEvaluating}
                  >
                    {isEvaluating ? (
                      <>Evaluating Rule Engine in Java 21...</>
                    ) : (
                      <><Play size={18} /> Run Instant Security Scan</>
                    )}
                  </button>

                  <button 
                    className="landing-btn-emerald" 
                    style={{ width: '100%', justifyContent: 'center', padding: '0.85rem' }}
                    onClick={handleSimulateFix}
                    disabled={isSimulatingFix || fixCompleted}
                  >
                    {isSimulatingFix ? (
                      <>Executing STS AssumeRole Patch...</>
                    ) : fixCompleted ? (
                      <><CheckCircle2 size={18} /> Fix Verified & Finding Resolved</>
                    ) : (
                      <><Zap size={18} /> Simulate 1-Click Auto-Remediation</>
                    )}
                  </button>
                </div>
              </div>

              {evalTime && !isEvaluating && (
                <div style={{ fontSize: '0.82rem', color: '#10b981', marginTop: '0.85rem', textAlign: 'center', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
                  <CheckCircle2 size={15} /> Evaluated in {evalTime}ms by Spring Boot Security Rule Engine
                </div>
              )}
            </div>
          </div>

          {/* Results Output */}
          {evaluationResult && !isEvaluating && (
            <div className="scanner-result-box">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '1rem', marginBottom: '1rem' }}>
                <div>
                  <h4 style={{ color: fixCompleted ? '#10b981' : '#ef4444', display: 'flex', alignItems: 'center', gap: 8, margin: '0 0 6px 0', fontSize: '1.15rem' }}>
                    {fixCompleted ? <CheckCircle2 size={20} /> : <AlertTriangle size={20} />} 
                    {fixCompleted ? `Resolved: ${evaluationResult.name}` : `Finding Detected: ${evaluationResult.name}`}
                  </h4>
                  <p style={{ color: '#94a3b8', fontSize: '0.9rem', margin: 0, lineHeight: 1.5 }}>
                    {evaluationResult.explanation}
                  </p>
                </div>

                <div style={{ textAlign: 'right' }}>
                  <span style={{ fontSize: '0.8rem', color: '#64748b' }}>Posture Impact</span>
                  <div style={{ fontSize: '1.3rem', fontWeight: 800, color: fixCompleted ? '#10b981' : '#ef4444' }}>
                    {fixCompleted ? '+0 (Restored)' : `${evaluationResult.scorePenalty} pts`}
                  </div>
                </div>
              </div>

              {/* Terminal Simulator Box if active */}
              {terminalLines.length > 0 && (
                <div className="terminal-window">
                  <div className="terminal-header">
                    <div style={{ display: 'flex', gap: 6 }}>
                      <span className="dot dot-red"></span>
                      <span className="dot dot-yellow"></span>
                      <span className="dot dot-green"></span>
                    </div>
                    <span style={{ fontSize: '0.75rem', color: '#64748b', fontFamily: 'monospace' }}>
                      SENTINEL REMEDIATION AGENT // STS EXECUTION LOG
                    </span>
                  </div>
                  <div className="terminal-body">
                    {terminalLines.map((line, idx) => (
                      <div key={idx} className="terminal-line" style={{ color: line.includes('SUCCESS') || line.includes('COMPLIANT') ? '#34d399' : line.includes('PATCH') ? '#93c5fd' : '#cbd5e1' }}>
                        {line}
                      </div>
                    ))}
                    {isSimulatingFix && <span className="terminal-cursor"></span>}
                  </div>
                </div>
              )}

              {/* Remediation Code Fix Snippet */}
              <div style={{ marginTop: '1.25rem', paddingTop: '1.25rem', borderTop: '1px solid rgba(255,255,255,0.08)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
                  <div style={{ display: 'flex', gap: '0.5rem' }}>
                    <button 
                      onClick={() => setScriptType('cli')}
                      style={{ 
                        background: scriptType === 'cli' ? 'rgba(59,130,246,0.2)' : 'transparent',
                        border: scriptType === 'cli' ? '1px solid #3b82f6' : '1px solid rgba(255,255,255,0.1)',
                        color: scriptType === 'cli' ? '#ffffff' : '#94a3b8',
                        padding: '0.35rem 0.85rem',
                        borderRadius: 6,
                        fontSize: '0.82rem',
                        fontWeight: 600,
                        cursor: 'pointer'
                      }}
                    >
                      AWS CLI Script
                    </button>
                    <button 
                      onClick={() => setScriptType('tf')}
                      style={{ 
                        background: scriptType === 'tf' ? 'rgba(59,130,246,0.2)' : 'transparent',
                        border: scriptType === 'tf' ? '1px solid #3b82f6' : '1px solid rgba(255,255,255,0.1)',
                        color: scriptType === 'tf' ? '#ffffff' : '#94a3b8',
                        padding: '0.35rem 0.85rem',
                        borderRadius: 6,
                        fontSize: '0.82rem',
                        fontWeight: 600,
                        cursor: 'pointer'
                      }}
                    >
                      Terraform Code
                    </button>
                  </div>

                  <button 
                    onClick={() => handleCopyScript(scriptType === 'cli' ? evaluationResult.remediationCli : evaluationResult.remediationTf)}
                    style={{ background: 'none', border: 'none', color: '#60a5fa', cursor: 'pointer', fontSize: '0.82rem', display: 'flex', alignItems: 'center', gap: 4, fontWeight: 600 }}
                  >
                    {copiedScript ? <><Check size={14} color="#10b981" /> Copied!</> : <><Copy size={14} /> Copy Fix Code</>}
                  </button>
                </div>

                <pre className="scanner-code-block" style={{ color: '#34d399', background: '#05070a' }}>
                  {scriptType === 'cli' ? evaluationResult.remediationCli : evaluationResult.remediationTf}
                </pre>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* ==========================================================================
          FEATURE 5: CORE CAPABILITIES GRID
          ========================================================================== */}
      <section id="features" className="landing-section">
        <div className="section-header">
          <span className="section-tag">Enterprise Capabilities</span>
          <h2 className="section-title">Built for Full Lifecycle Cloud Security</h2>
          <p className="section-description">
            Everything security operations and DevOps teams need to discover assets, quantify exposure, and enforce policy compliance across multi-cloud environments.
          </p>
        </div>

        <div className="features-grid">
          <div className="glass-card feature-card">
            <div className="feature-icon-wrapper">
              <Server size={24} />
            </div>
            <h3 className="feature-title">Agentless Asset Inventory</h3>
            <p className="feature-desc">
              Automatic discovery of virtual machines, storage buckets, IAM identities, databases, and network gateways without installing host agents.
            </p>
            <Link to="/assets" className="feature-link">
              Explore Asset Catalog <ArrowRight size={14} />
            </Link>
          </div>

          <div className="glass-card feature-card">
            <div className="feature-icon-wrapper" style={{ background: 'rgba(239,68,68,0.12)', color: '#ef4444', borderColor: 'rgba(239,68,68,0.25)' }}>
              <ShieldAlert size={24} />
            </div>
            <h3 className="feature-title">Misconfiguration Evaluator</h3>
            <p className="feature-desc">
              Continuous evaluation engine inspecting resource state against 150+ security rules to isolate exposure before exploit attempt.
            </p>
            <Link to="/findings" className="feature-link">
              Inspect Security Findings <ArrowRight size={14} />
            </Link>
          </div>

          <div className="glass-card feature-card">
            <div className="feature-icon-wrapper" style={{ background: 'rgba(139,92,246,0.12)', color: '#a78bfa', borderColor: 'rgba(139,92,246,0.25)' }}>
              <Network size={24} />
            </div>
            <h3 className="feature-title">Resource Dependency Graph</h3>
            <p className="feature-desc">
              Interactive node topology mapping relationships between cloud accounts, VPC networks, roles, and exposed endpoints.
            </p>
            <Link to="/resource-graph" className="feature-link">
              Launch Topology Graph <ArrowRight size={14} />
            </Link>
          </div>

          <div className="glass-card feature-card">
            <div className="feature-icon-wrapper" style={{ background: 'rgba(16,185,129,0.12)', color: '#10b981', borderColor: 'rgba(16,185,129,0.25)' }}>
              <Terminal size={24} />
            </div>
            <h3 className="feature-title">Automated Remediation</h3>
            <p className="feature-desc">
              One-click patch execution with auto-generated Terraform code, CloudFormation templates, and AWS CLI commands.
            </p>
            <Link to="/remediation" className="feature-link">
              View Remediation Hub <ArrowRight size={14} />
            </Link>
          </div>

          <div className="glass-card feature-card">
            <div className="feature-icon-wrapper" style={{ background: 'rgba(245,158,11,0.12)', color: '#f59e0b', borderColor: 'rgba(245,158,11,0.25)' }}>
              <Sliders size={24} />
            </div>
            <h3 className="feature-title">Exception Governance</h3>
            <p className="feature-desc">
              Time-bound risk acceptance approval workflows with justification records, expiry tracking, and full audit logging.
            </p>
            <Link to="/exceptions" className="feature-link">
              Manage Exceptions <ArrowRight size={14} />
            </Link>
          </div>

          <div className="glass-card feature-card">
            <div className="feature-icon-wrapper" style={{ background: 'rgba(56,189,248,0.12)', color: '#38bdf8', borderColor: 'rgba(56,189,248,0.25)' }}>
              <FileText size={24} />
            </div>
            <h3 className="feature-title">Audit Reports & Exports</h3>
            <p className="feature-desc">
              Executive PDF reports and CSV exports ready for board reviews, external compliance audits, and security officers.
            </p>
            <Link to="/reports" className="feature-link">
              Generate Reports <ArrowRight size={14} />
            </Link>
          </div>
        </div>
      </section>

      {/* ==========================================================================
          FEATURE 6: TABBED SHOWCASE CONSOLE
          ========================================================================== */}
      <section id="showcase" className="landing-section">
        <div className="section-header">
          <span className="section-tag">Interactive Console Preview</span>
          <h2 className="section-title">Designed for Modern Security Operations</h2>
          <p className="section-description">
            Experience the clean, focused user interface crafted for fast navigation and instant threat context.
          </p>
        </div>

        <div className="showcase-tabs">
          <button 
            className={`showcase-tab-btn ${activeTab === 'overview' ? 'active' : ''}`}
            onClick={() => setActiveTab('overview')}
          >
            <BarChart3 size={16} /> Executive Dashboard
          </button>
          <button 
            className={`showcase-tab-btn ${activeTab === 'findings' ? 'active' : ''}`}
            onClick={() => setActiveTab('findings')}
          >
            <ShieldAlert size={16} /> Findings Matrix
          </button>
          <button 
            className={`showcase-tab-btn ${activeTab === 'graph' ? 'active' : ''}`}
            onClick={() => setActiveTab('graph')}
          >
            <Network size={16} /> Topology Graph
          </button>
          <button 
            className={`showcase-tab-btn ${activeTab === 'compliance' ? 'active' : ''}`}
            onClick={() => setActiveTab('compliance')}
          >
            <Layers size={16} /> Compliance Benchmarks
          </button>
        </div>

        <div className="glass-card showcase-preview-card">
          {activeTab === 'overview' && (
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem', borderBottom: '1px solid rgba(255,255,255,0.08)', paddingBottom: '1rem' }}>
                <h3 style={{ margin: 0, color: '#ffffff' }}>Executive Risk Dashboard Overview</h3>
                <span style={{ fontSize: '0.75rem', background: 'rgba(59,130,246,0.15)', color: '#60a5fa', padding: '3px 8px', borderRadius: 4, fontWeight: 700 }}>LIVE DEMO VIEW</span>
              </div>
              <div className="visual-metric-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))' }}>
                <div className="metric-box">
                  <div className="metric-box-title">Total Monitored Assets</div>
                  <div className="metric-box-val">1,420</div>
                </div>
                <div className="metric-box">
                  <div className="metric-box-title">Overall Risk Score</div>
                  <div className="metric-box-val" style={{ color: '#10b981' }}>88 / 100</div>
                </div>
                <div className="metric-box">
                  <div className="metric-box-title">Critical Vulnerabilities</div>
                  <div className="metric-box-val" style={{ color: '#ef4444' }}>2</div>
                </div>
                <div className="metric-box">
                  <div className="metric-box-title">Connected Accounts</div>
                  <div className="metric-box-val">12</div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'findings' && (
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem', borderBottom: '1px solid rgba(255,255,255,0.08)', paddingBottom: '1rem' }}>
                <h3 style={{ margin: 0, color: '#ffffff' }}>Active Security Findings (Filtered by Criticality)</h3>
                <button className="landing-btn-secondary" onClick={() => navigate('/findings')}>Open Full Findings Table</button>
              </div>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.88rem', color: '#e2e8f0' }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid rgba(255,255,255,0.1)', textAlign: 'left' }}>
                    <th style={{ padding: '8px' }}>Severity</th>
                    <th style={{ padding: '8px' }}>Title / Finding</th>
                    <th style={{ padding: '8px' }}>Resource</th>
                    <th style={{ padding: '8px' }}>Rule</th>
                    <th style={{ padding: '8px' }}>Status</th>
                  </tr>
                </thead>
                <tbody>
                  <tr style={{ borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
                    <td style={{ padding: '10px 8px' }}><span style={{ background: 'rgba(239,68,68,0.2)', color: '#ef4444', padding: '2px 8px', borderRadius: 4, fontWeight: 700, fontSize: '0.75rem' }}>CRITICAL</span></td>
                    <td style={{ padding: '10px 8px' }}>Exposed EC2 Instance SSH Port 22</td>
                    <td style={{ padding: '10px 8px', fontFamily: 'monospace' }}>ec2-prod-web-01</td>
                    <td style={{ padding: '10px 8px', fontFamily: 'monospace', color: '#60a5fa' }}>CSPM-EC2-001</td>
                    <td style={{ padding: '10px 8px' }}><span style={{ background: 'rgba(239,68,68,0.15)', color: '#ef4444', padding: '2px 8px', borderRadius: 4, fontSize: '0.75rem', fontWeight: 600 }}>OPEN</span></td>
                  </tr>
                  <tr style={{ borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
                    <td style={{ padding: '10px 8px' }}><span style={{ background: 'rgba(245,158,11,0.2)', color: '#f59e0b', padding: '2px 8px', borderRadius: 4, fontWeight: 700, fontSize: '0.75rem' }}>HIGH</span></td>
                    <td style={{ padding: '10px 8px' }}>S3 Bucket Lacks Encryption & Public Access</td>
                    <td style={{ padding: '10px 8px', fontFamily: 'monospace' }}>customer-pii-data</td>
                    <td style={{ padding: '10px 8px', fontFamily: 'monospace', color: '#60a5fa' }}>CSPM-S3-002</td>
                    <td style={{ padding: '10px 8px' }}><span style={{ background: 'rgba(239,68,68,0.15)', color: '#ef4444', padding: '2px 8px', borderRadius: 4, fontSize: '0.75rem', fontWeight: 600 }}>OPEN</span></td>
                  </tr>
                </tbody>
              </table>
            </div>
          )}

          {activeTab === 'graph' && (
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem', borderBottom: '1px solid rgba(255,255,255,0.08)', paddingBottom: '1rem' }}>
                <h3 style={{ margin: 0, color: '#ffffff' }}>Cloud Topology & Exposure Node Graph</h3>
                <button className="landing-btn-secondary" onClick={() => navigate('/resource-graph')}>Launch Full Graph Canvas</button>
              </div>
              <div style={{ height: 240, background: '#080c14', borderRadius: 10, display: 'flex', alignItems: 'center', justifyContent: 'center', flexDirection: 'column', gap: 12 }}>
                <Network size={40} color="#60a5fa" />
                <p style={{ color: '#94a3b8', margin: 0, fontSize: '0.9rem' }}>
                  Interactive Node Network: Internet → IGW Gateway → Public SG → EC2 Instance (EXPOSED)
                </p>
              </div>
            </div>
          )}

          {activeTab === 'compliance' && (
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem', borderBottom: '1px solid rgba(255,255,255,0.08)', paddingBottom: '1rem' }}>
                <h3 style={{ margin: 0, color: '#ffffff' }}>Framework Compliance Status</h3>
                <span style={{ fontSize: '0.75rem', background: 'rgba(16,185,129,0.15)', color: '#10b981', padding: '3px 8px', borderRadius: 4, fontWeight: 700 }}>AUDIT READY</span>
              </div>
              <div className="compliance-grid">
                <div className="glass-card compliance-badge-card">
                  <ShieldCheck size={28} color="#10b981" />
                  <h4>CIS AWS v2.0</h4>
                  <p>94% Passed (142 / 150)</p>
                </div>
                <div className="glass-card compliance-badge-card">
                  <Lock size={28} color="#60a5fa" />
                  <h4>NIST SP 800-53</h4>
                  <p>91% Passed (88 / 96)</p>
                </div>
                <div className="glass-card compliance-badge-card">
                  <CheckCircle2 size={28} color="#a78bfa" />
                  <h4>SOC 2 Type II</h4>
                  <p>96% Passed (48 / 50)</p>
                </div>
                <div className="glass-card compliance-badge-card">
                  <Database size={28} color="#f59e0b" />
                  <h4>PCI-DSS 4.0</h4>
                  <p>89% Passed (34 / 38)</p>
                </div>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* ==========================================================================
          FAQ ACCORDION SECTION
          ========================================================================== */}
      <section id="faq" className="landing-section">
        <div className="section-header">
          <span className="section-tag">Got Questions?</span>
          <h2 className="section-title">Frequently Asked Questions</h2>
          <p className="section-description">
            Everything you need to know about Sentinel CSPM architecture, zero-cost alternatives, and posture score calculation.
          </p>
        </div>

        <div className="faq-grid">
          {[
            {
              q: 'Why was my initial posture score 0/100? Does it mean there are no issues?',
              a: 'No, 0/100 means the opposite: your cloud environment has accumulated critical security risks that completely exhausted the baseline score. The Sentinel scoring model starts at 100 points and deducts 25 points for each Critical finding, 15 points for each High finding, and 5 points for Medium findings. For example, 4 Critical (-100) and 6 High (-90) deductions equal -190 points, pinning the score at 0/100 until remediations are performed.'
            },
            {
              q: 'Can I protect my perimeter and APIs without paying for expensive AWS WAF and API Gateway?',
              a: 'Yes! Sentinel CSPM provides native architectural guidance for zero-cost open-source tools: BunkerWeb (an all-in-one OWASP Core Rule Set WAF in a single Docker container), Kong Gateway OSS + Coraza WAF (ultra-high throughput API gateway with OWASP CRS), and Cloudflare Free Tier. These completely eliminate recurring AWS WAF and API Gateway request bills.'
            },
            {
              q: 'How does Sentinel CSPM discover assets without agents?',
              a: 'Sentinel CSPM operates 100% agentlessly. It connects to your AWS account using AWS Security Token Service (STS) AssumeRole with an organization-scoped External ID. It queries read-only configuration APIs (EC2 DescribeInstances, S3 GetBucketPolicy, IAM GetRole, etc.) without placing any load or agents on production instances.'
            },
            {
              q: 'Is audit logging free in AWS CloudTrail?',
              a: 'Yes! AWS CloudTrail provides the first management event trail in each region completely free of charge. Sentinel CSPM pairs this with Wazuh OSS SIEM so you get comprehensive, compliance-grade event logging and threat correlation at $0 cloud software cost.'
            },
            {
              q: 'Does Sentinel CSPM persist real database data?',
              a: 'Yes. Sentinel CSPM runs against a real PostgreSQL 17 relational database. Every discovered asset, finding lifecycle state change, exception approval, and remediation log is durably stored in PostgreSQL with complete foreign key integrity and audit trails.'
            }
          ].map((item, idx) => (
            <div 
              key={idx}
              className="glass-card faq-item"
              onClick={() => setOpenFaq(openFaq === idx ? null : idx)}
            >
              <div className="faq-question">
                <span>{item.q}</span>
                {openFaq === idx ? <ChevronUp size={18} color="#60a5fa" /> : <ChevronDown size={18} color="#64748b" />}
              </div>
              {openFaq === idx && (
                <div className="faq-answer">
                  {item.a}
                </div>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* ==========================================================================
          BOTTOM CALL TO ACTION BANNER
          ========================================================================== */}
      <div className="cta-banner">
        <h2>Ready to Secure Your Cloud Environments?</h2>
        <p>
          Launch the interactive Sentinel CSPM console now to explore cloud inventory, security findings, topology graphs, and automated remediation workflows.
        </p>
        <div style={{ display: 'flex', gap: '1rem', justifyContent: 'center', flexWrap: 'wrap' }}>
          <button className="landing-btn-primary" onClick={() => navigate('/dashboard')}>
            Launch Live Console <ArrowRight size={18} />
          </button>
          <button className="landing-btn-secondary" onClick={() => navigate('/register')}>
            Create Free Account
          </button>
        </div>
      </div>

      {/* ==========================================================================
          FOOTER
          ========================================================================== */}
      <footer className="landing-footer">
        <div className="footer-content">
          <div>
            <div className="landing-logo" style={{ marginBottom: '1rem' }}>
              <div className="landing-logo-icon">
                <ShieldCheck size={20} color="#ffffff" />
              </div>
              <span>Sentinel CSPM</span>
            </div>
            <p style={{ color: '#94a3b8', fontSize: '0.88rem', maxWidth: 360, lineHeight: 1.65 }}>
              Enterprise Cloud Security Posture Management. Continuous multi-account AWS asset discovery, CIS benchmark compliance, zero-cost defense architectures, and verified automated remediation.
            </p>
          </div>

          <div className="footer-col">
            <h5>Navigation</h5>
            <ul>
              <li><Link to="/dashboard">Dashboard</Link></li>
              <li><Link to="/findings">Findings</Link></li>
              <li><Link to="/assets">Cloud Assets</Link></li>
              <li><Link to="/resource-graph">Resource Graph</Link></li>
              <li><Link to="/remediation">Remediation</Link></li>
            </ul>
          </div>

          <div className="footer-col">
            <h5>Protection Pillars</h5>
            <ul>
              <li><Link to="/application-security">AppSec & WAF Advisor</Link></li>
              <li><Link to="/logging">CloudTrail & SIEM Advisor</Link></li>
              <li><Link to="/identity">Identity Security</Link></li>
              <li><Link to="/data-security">Data Security</Link></li>
              <li><Link to="/network-security">Network Security</Link></li>
            </ul>
          </div>

          <div className="footer-col">
            <h5>Account & Access</h5>
            <ul>
              <li><Link to="/login">User Sign In</Link></li>
              <li><Link to="/register">Create User Account</Link></li>
              <li><Link to="/settings">Organization Settings</Link></li>
              <li><Link to="/help">Help & Documentation</Link></li>
            </ul>
          </div>
        </div>

        <div className="footer-bottom">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span className="pulse-dot"></span>
            <span>All Spring Boot Security Rule Evaluators Operational • PostgreSQL 17 Connected</span>
          </div>
          <div style={{ display: 'flex', gap: 16, alignItems: 'center' }}>
            <Link to="/privacy" style={{ color: '#64748b' }}>Privacy</Link>
            <Link to="/terms" style={{ color: '#64748b' }}>Terms</Link>
            <Link to="/support" style={{ color: '#64748b' }}>Support</Link>
            <span>© 2026 Sentinel CSPM Platform</span>
          </div>
        </div>
      </footer>
    </div>
  )
}
