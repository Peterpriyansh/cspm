export type Severity = 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW' | 'INFO'
export type FindingStatus = 'OPEN' | 'IN_PROGRESS' | 'RESOLVED' | 'ACCEPTED' | 'ACCEPTED_RISK' | 'SUPPRESSED' | 'EXCEPTION'
export interface Finding {
  id: string; title: string; severity: Severity; service: string; resource: string
  region: string; account: string; status: FindingStatus; firstSeen: string; rule: string
}
export interface TrendPoint { date: string; score: number; risk: number; compliance: number; findings: number; resolved: number }
export interface Dashboard {
  score: number; totalAssets: number; protectedAssets: number; accounts: number; openFindings: number; resolvedFindings: number
  lastScan: string; counts: Record<Severity, number>; trend: TrendPoint[]; criticalFindings: Finding[]
  categories: { name: string; score: number }[]; topAssets: TopAsset[]; recentScans: Scan[]
  activity: { time: string; text: string }[]; actions: string[]; compliance: number
}
export interface Asset {
  id: string; name: string; resourceId: string; service: string; region: string
  account: string; environment: string; risk: Severity; status: 'SECURE' | 'AT_RISK' | 'UNKNOWN'; lastSeen: string
}
export interface Account {
  id: string | number; name: string; accountId: string; provider: 'AWS' | 'Azure' | 'GCP'; region: string; environment?: string
  status: 'CONNECTED' | 'DISCONNECTED' | 'ERROR' | 'SYNCING' | 'SIMULATED' | 'ACCESS_DENIED' | 'ROLE_INVALID' | 'WRONG_ACCOUNT'
  lastScan?: string; assets?: number; findings?: number; score?: number
  roleArn?: string; remediationRoleArn?: string; externalId?: string; lastValidatedAt?: string; lastError?: string
}
export interface PageMetric { label: string; value: string; hint?: string }
/** Column spec "Label:type" where type is sev | pill | mono. Rows align with columns. */
export interface PageConfig { title: string; question: string; metrics: PageMetric[]; columns: string[]; rows: string[][] }
export type ScanStage = 'QUEUED' | 'INITIALIZING' | 'DISCOVERING' | 'ANALYZING' | 'EVALUATING' | 'COMPLETED' | 'FAILED' | 'PARTIAL_FAILURE'
export interface Scan { id: string; type: string; status: ScanStage; resources: number; findings: number; duration: string; startedAt: string }
export type TaskStatus = 'OPEN' | 'IN_PROGRESS' | 'RESOLVED' | 'ACCEPTED' | 'SUPPRESSED' | 'ACCEPTED_RISK'
export interface RemediationTask { id: string; finding: string; findingId?: number; resource: string; severity: Severity; owner: string; due: string; status: TaskStatus; ruleId?: string; canAutomate?: boolean }
export interface AppNotification { id: string; title: string; severity: Severity; time: string; to: string }
export interface SearchResult { type: 'Finding' | 'Asset' | 'Account' | 'Rule'; label: string; sub: string; to: string }
export interface Report { id: string; name: string; type: string; date: string; environment: string; score: number; status: 'READY' | 'GENERATING' | 'SCHEDULED'; details?: Record<string, any> }
export interface ExceptionRequest { id: string; finding: string; reason: string; requester: string; approver: string; expires: string; status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'EXPIRED' }
export interface SettingField { key: string; label: string; kind: 'text' | 'toggle' | 'select'; value: string | boolean; options?: string[] }
export interface Extras { heatmap: { service: string; counts: number[] }[]; riskByCategory: { name: string; value: number }[]; frameworkScores: { name: string; value: number }[]; modules: string[]; roles: { role: string; access: string }[] }
export interface Scope { environment: string; account: string }
export interface TopAsset extends Asset { riskScore: number; findingCount: number }
export interface ProtectionRow { resource: string; category: string; issue: string; severity: Severity; account: string; region: string }
export interface ProtectionConfig { title: string; question: string; metrics: PageMetric[]; chartTitle: string; chart: { name: string; value: number }[]; rows: ProtectionRow[] }
export interface GraphNode { id: string; label: string; kind: string; risk: string; x: number; y: number; note: string }

