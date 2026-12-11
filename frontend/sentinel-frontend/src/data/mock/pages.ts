import type { PageConfig } from '@/types'
const m = (...a: string[][]): PageMetric[] => a.map(([label, value, hint]) => ({ label, value, hint }))
type PageMetric = PageConfig['metrics'][number]
const P = (title: string, question: string, metrics: PageMetric[], columns: string[], rows: string[][]): PageConfig => ({ title, question, metrics, columns, rows })

export const pageConfigs: Record<string, PageConfig> = {
  '/risk': P('Risk Center', 'What should I fix first?', m(['Overall risk', '42 / 100', 'simulated'], ['Critical', '4'], ['High', '12']), ['Asset:mono', 'Service', 'Account', 'Risk:sev', 'Findings'],
    [['prod-customer-data-exports', 'S3', 'Engineering Production', 'CRITICAL', '3'], ['bastion-access', 'Security Groups', 'Analytics Platform', 'HIGH', '2'], ['svc-payments-deploy', 'IAM', 'Payment Services', 'HIGH', '2']]),
  '/rules': P('Security Rules', 'How are resources being evaluated?', m(['Rules', '8'], ['Enabled', '8'], ['Avg pass rate', '81%']), ['Rule ID:mono', 'Name', 'Service', 'Severity:sev', 'Pass rate', 'Last evaluated'],
    [['CSPM-AWS-S3-001', 'S3 Public Access', 'S3', 'CRITICAL', '88%', '2026-10-03'], ['CSPM-IAM-001', 'IAM MFA Required', 'IAM', 'HIGH', '72%', '2026-10-03'], ['CSPM-NET-001', 'SSH Public Exposure', 'EC2', 'HIGH', '90%', '2026-10-03'], ['CSPM-NET-002', 'RDP Public Exposure', 'EC2', 'HIGH', '94%', '2026-10-03'], ['CSPM-LOG-001', 'CloudTrail Enabled', 'CloudTrail', 'MEDIUM', '75%', '2026-10-03'], ['CSPM-ENC-001', 'EBS Encryption', 'EBS', 'MEDIUM', '83%', '2026-10-03'], ['CSPM-IAM-002', 'Root Account Access Key', 'IAM', 'CRITICAL', '75%', '2026-10-03']]),
  '/policies': P('Security Policies', 'Which policies govern my environment?', m(['Policies', '7'], ['Violations', '34']), ['Policy', 'Scope', 'Status:pill', 'Rules', 'Violations'],
    [['Identity Policy', 'All accounts', 'ACTIVE', '12', '11'], ['Network Policy', 'Production', 'ACTIVE', '9', '8'], ['Encryption Policy', 'All accounts', 'ACTIVE', '6', '7'], ['Backup Policy', 'Production', 'DRAFT', '4', '0']]),
  '/scans': P('Scans', 'When was the environment evaluated?', m(['Last scan', '2026-10-03 06:12'], ['Mode', 'SIMULATED SCAN']), ['Scan:mono', 'Type', 'Status:pill', 'Resources', 'Findings', 'Duration'],
    [['SCN-2291', 'Full', 'COMPLETED', '92', '61', '4m 12s'], ['SCN-2290', 'Quick', 'COMPLETED', '40', '18', '1m 05s'], ['SCN-2289', 'Account', 'FAILED', '9', '0', '0m 31s']]),
  '/compliance': P('Compliance', 'Which controls are passing or failing? (control mapping, not certification)', m(['CIS AWS (mapped)', '74%'], ['Failed controls', '9'], ['Not tested', '6']), ['Framework', 'Score', 'Passed', 'Failed', 'Coverage'],
    [['CIS AWS Foundations', '74%', '31', '9', '88%'], ['NIST', '69%', '48', '22', '71%'], ['ISO 27001', '71%', '52', '21', '76%'], ['SOC 2', '77%', '40', '12', '82%'], ['PCI DSS', '66%', '38', '19', '64%']]),
  '/frameworks': P('Frameworks', 'Which frameworks am I mapped to?', m(['Frameworks', '7']), ['Framework', 'Controls', 'Mapped rules'], [['CIS AWS Foundations', '40', '28'], ['NIST', '70', '34'], ['GDPR', '24', '15']]),
  '/controls': P('Controls', 'Which controls need attention?', m(['Failing', '9']), ['Control:mono', 'Title', 'Status:pill', 'Affected', 'Findings'],
    [['CIS 1.4', 'No root access key', 'FAIL', '1', '1'], ['CIS 1.10', 'MFA for console users', 'FAIL', '3', '4'], ['CIS 3.1', 'CloudTrail enabled', 'PASS', '0', '0']]),
  '/remediation': P('Remediation', 'How do I fix the issue?', m(['Open', '9'], ['In progress', '3'], ['Resolved', '14']), ['Task:mono', 'Finding', 'Severity:sev', 'Owner', 'Due', 'Status:pill'],
    [['TSK-310', 'S3 bucket allows public access', 'CRITICAL', 'A. Rao', '2026-10-05', 'OPEN'], ['TSK-307', 'Root account access key', 'CRITICAL', 'S. Iyer', '2026-10-06', 'IN PROGRESS'], ['TSK-301', 'SSH exposed to internet', 'HIGH', 'M. Khan', '2026-10-09', 'OPEN']]),
  '/exceptions': P('Exceptions', 'What risk has been accepted or suppressed?', m(['Pending', '2'], ['Approved', '5']), ['Finding', 'Reason', 'Requester', 'Expires', 'Status:pill'],
    [['EBS volume not encrypted', 'Legacy volume, migration planned', 'M. Khan', '2026-12-31', 'APPROVED'], ['CloudTrail incomplete', 'Awaiting org trail rollout', 'S. Iyer', '2026-11-15', 'PENDING']]),
  '/alerts': P('Alerts', 'What needs attention now?', m(['Unread', '4']), ['Alert', 'Priority:sev', 'Time', 'Status:pill'],
    [['Critical finding: public S3 bucket', 'CRITICAL', '2026-10-03 06:14', 'UNREAD'], ['Security score dropped 3 points', 'MEDIUM', '2026-10-02 18:40', 'READ'], ['Simulated scan completed', 'INFO', '2026-10-03 06:12', 'READ']]),
  '/trends': P('Security Trends', 'Is my posture improving?', m(['Score (30d)', '+9'], ['New findings', '41'], ['Resolved', '56']), ['Week', 'Score', 'New', 'Resolved'], [['Sep 07', '66', '12', '8'], ['Sep 14', '70', '9', '14'], ['Sep 21', '74', '11', '16'], ['Sep 28', '78', '9', '18']]),
  '/executive': P('Executive Overview', 'What can I communicate to management?', m(['Posture', '78 / 100', 'simulated'], ['Key action', '4 critical findings require attention']), ['Top risk area', 'Exposure', 'Trend'], [['Data exposure', 'Public storage', 'Improving'], ['Identity', 'Missing MFA', 'Flat']]),
  '/reports': P('Reports', 'What can I export?', m(['Reports', '7']), ['Report', 'Type', 'Date', 'Status:pill'], [['Security Posture Report', 'Posture', '2026-10-01', 'READY'], ['Compliance Report', 'Compliance', '2026-09-30', 'READY'], ['Executive Report', 'Executive', '2026-10-03', 'SCHEDULED']]),
  '/audit': P('Audit Logs', 'Who did what and when?', m(['Events (24h)', '126']), ['Timestamp:mono', 'User', 'Action', 'Object', 'Result:pill'],
    [['2026-10-03 06:12', 'system', 'Scan completed', 'SCN-2291', 'SUCCESS'], ['2026-10-03 05:58', 'a.rao', 'Finding updated', 'FND-1042', 'SUCCESS'], ['2026-10-02 17:20', 's.iyer', 'Login', '-', 'FAILED']]),
  '/users': P('Users & Roles', 'Who can access this product?', m(['Users', '9'], ['Roles', '5']), ['User', 'Role', 'Status:pill', 'Last login'],
    [['A. Rao', 'Security Analyst', 'ACTIVE', '2026-10-03'], ['S. Iyer', 'Administrator', 'ACTIVE', '2026-10-02'], ['M. Khan', 'Cloud Engineer', 'ACTIVE', '2026-10-01'], ['R. Das', 'Auditor', 'INVITED', '-']]),
}
