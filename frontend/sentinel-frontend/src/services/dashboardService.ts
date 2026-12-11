import type {
  Dashboard,
  Scope,
  TrendPoint,
  Finding,
  TopAsset,
  Scan,
} from '@/types'

import { request, withAccountId } from './http'
import { getAccounts } from './accountService'
import { getAssets } from './assetService'
import { getScanHistoryList } from './scanService'
import { getFindings } from './findingService'

type BackendDashboardResponse = {
  totalResources: number
  totalFindings: number
  criticalFindings: number
  highFindings: number
  mediumFindings: number
  lowFindings: number
  openFindings: number
  inProgressFindings: number
  resolvedFindings: number
  securityScore: number
}

function formatLastScan(scannedAt?: string): string {
  if (!scannedAt) return 'No scan run yet'
  const date = new Date(scannedAt)
  if (Number.isNaN(date.getTime())) return 'Recently'
  return date.toLocaleString()
}

export const getTrends = async (accountId?: number | string | null): Promise<TrendPoint[]> => {
  const result = await request<TrendPoint[]>(withAccountId('/api/trends', accountId), () => [])
  return Array.isArray(result) ? result : []
}

export const getDashboard = async (
  _scope?: Scope,
  accountId?: number | string | null
): Promise<Dashboard> => {
  // 1. Fetch live metrics directly from PostgreSQL backend scoped to the selected AWS account
  const backendData = await request<BackendDashboardResponse>(
    withAccountId('/api/dashboard', accountId),
    () => ({
      totalResources: 0,
      totalFindings: 0,
      criticalFindings: 0,
      highFindings: 0,
      mediumFindings: 0,
      lowFindings: 0,
      openFindings: 0,
      inProgressFindings: 0,
      resolvedFindings: 0,
      securityScore: 100,
    })
  )

  // 2. Fetch real accounts, scans, findings, assets, trends, and audit logs for the selected account
  const accounts = await getAccounts().catch(() => [])
  const scans = await getScanHistoryList(accountId).catch(() => [])
  const allFindings = await getFindings(accountId).catch(() => [])
  const assets = await getAssets(accountId).catch(() => [])
  const trend = await getTrends(accountId).catch(() => [])

  const latestScanTime = scans.length > 0 ? scans[0].scannedAt : undefined

  // Critical / high findings from real database
  const criticalFindings: Finding[] = allFindings.filter(
    (f) => (f.severity === 'CRITICAL' || f.severity === 'HIGH') && f.status !== 'RESOLVED'
  )

  // Top assets with real risk ratings
  const topAssets: TopAsset[] = assets.slice(0, 5).map((a) => {
    const assetFindings = allFindings.filter(
      (f) => (f.resource === a.name || f.resource === a.resourceId) && f.status !== 'RESOLVED'
    )
    const hasCrit = assetFindings.some((f) => f.severity === 'CRITICAL')
    const hasHigh = assetFindings.some((f) => f.severity === 'HIGH')
    const calculatedRisk = hasCrit ? 95 : hasHigh ? 75 : assetFindings.length > 0 ? 50 : 20

    return {
      ...a,
      riskScore: calculatedRisk,
      findingCount: assetFindings.length,
    }
  })

  // Recent scans from database history
  const recentScans: Scan[] = scans.slice(0, 5).map((s) => ({
    id: `SCAN-${s.id}`,
    type: `AWS (${s.scanScope || 'us-east-1'})`,
    status: (s.status === 'COMPLETED' || s.status === 'PARTIAL_FAILURE' ? 'COMPLETED' : 'FAILED') as any,
    resources: s.resourcesScanned ?? 0,
    findings: s.findingsCount ?? 0,
    duration: 'Live',
    startedAt: s.scannedAt ? new Date(s.scannedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'Recently',
  }))

  // Real audit logs
  let activity: { time: string; text: string }[] = []
  try {
    const auditLogs = await request<any[]>('/api/audit-logs', () => [])
    if (auditLogs && Array.isArray(auditLogs) && auditLogs.length > 0) {
      activity = auditLogs.slice(0, 5).map((l) => ({
        time: l.timestamp ? new Date(l.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'Recently',
        text: l.description || l.action || 'Audit log event',
      }))
    }
  } catch {
    // Keep empty if none
  }

  // Actionable remediation steps derived purely from real detected findings
  const openViolations = allFindings.filter((f) => f.status === 'OPEN' || f.status === 'IN_PROGRESS')
  const actions: string[] = []

  if (openViolations.some((f) => f.rule === 'CSPM-EC2-001' || f.rule === 'CSPM-EC2-002')) {
    actions.push('Revoke unrestricted public ingress (0.0.0.0/0) on flagged EC2 Security Groups.')
  }
  if (openViolations.some((f) => f.rule === 'CSPM-S3-001' || f.rule === 'CSPM-S3-002')) {
    actions.push('Enforce S3 Block Public Access to prevent accidental data exposure.')
  }
  if (openViolations.some((f) => f.rule === 'CSPM-IAM-001')) {
    actions.push('Enforce Multi-Factor Authentication (MFA) across all active IAM user accounts.')
  }
  if (openViolations.some((f) => f.rule === 'CSPM-CT-001' || f.rule === 'CSPM-CT-002')) {
    actions.push('Configure and activate multi-region CloudTrail logging for management events.')
  }
  if (openViolations.some((f) => f.rule === 'CSPM-BAK-001')) {
    actions.push('Encrypt unencrypted EBS volumes and establish snapshot retention schedules.')
  }
  if (openViolations.some((f) => f.rule === 'CSPM-EC2-003')) {
    actions.push('Require IMDSv2 on EC2 instances to mitigate SSRF metadata credential extraction.')
  }
  if (actions.length === 0) {
    if (backendData.totalResources === 0) {
      actions.push('Connect your AWS account via the Accounts wizard to initiate live inventory discovery.')
    } else {
      actions.push('All evaluated cloud resources currently meet baseline security requirements.')
    }
  }

  // Dynamic category calculations based on actual inventory
  const ec2Issues = openViolations.filter((f) => f.service === 'EC2').length
  const s3Issues = openViolations.filter((f) => f.service === 'S3').length
  const iamIssues = openViolations.filter((f) => f.service === 'IAM').length
  const ctIssues = openViolations.filter((f) => f.service === 'CloudTrail' || f.service === 'CLOUDTRAIL').length

  const categories = [
    { name: 'Compute Security (EC2)', score: Math.max(20, 100 - ec2Issues * 20) },
    { name: 'Storage & Data (S3)', score: Math.max(20, 100 - s3Issues * 25) },
    { name: 'Identity & Access (IAM)', score: Math.max(20, 100 - iamIssues * 20) },
    { name: 'Logging & Monitoring (CloudTrail)', score: Math.max(20, 100 - ctIssues * 25) },
  ]

  const totalAssets = backendData.totalResources > 0 ? backendData.totalResources : assets.length
  const openFindings = backendData.openFindings > 0 ? backendData.openFindings : openViolations.length
  const resolvedFindings = backendData.resolvedFindings > 0 ? backendData.resolvedFindings : allFindings.filter((f) => f.status === 'RESOLVED').length
  const score = totalAssets > 0 ? backendData.securityScore : 100

  return {
    score,
    totalAssets,
    protectedAssets: Math.max(0, totalAssets - openFindings),
    accounts: accountId
      ? accounts.filter((a) => String(a.id) === String(accountId)).length
      : accounts.filter((a) => (a.status || '').toUpperCase() === 'CONNECTED').length,
    openFindings,
    resolvedFindings,
    compliance: totalAssets > 0 ? Math.max(20, Math.min(100, score)) : 100,
    lastScan: formatLastScan(latestScanTime),

    counts: {
      CRITICAL: backendData.criticalFindings || allFindings.filter((f) => f.severity === 'CRITICAL' && f.status !== 'RESOLVED').length,
      HIGH: backendData.highFindings || allFindings.filter((f) => f.severity === 'HIGH' && f.status !== 'RESOLVED').length,
      MEDIUM: backendData.mediumFindings || allFindings.filter((f) => f.severity === 'MEDIUM' && f.status !== 'RESOLVED').length,
      LOW: backendData.lowFindings || allFindings.filter((f) => f.severity === 'LOW' && f.status !== 'RESOLVED').length,
      INFO: 0,
    },

    trend,

    categories,
    criticalFindings,
    topAssets,
    recentScans,
    activity,
    actions,
  }
}
