export type GraphRisk = 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW' | 'INFO'
export interface GraphNode { id: string; label: string; kind: string; risk: GraphRisk; x: number; y: number; note: string }
export const graphNodes: GraphNode[] = [
  { id: 'net', label: 'Internet', kind: 'Network', risk: 'INFO', x: 260, y: 0, note: 'External traffic source' },
  { id: 'alb', label: 'public-web-alb', kind: 'Load Balancer', risk: 'LOW', x: 260, y: 100, note: 'us-east-1 · HTTPS listener' },
  { id: 'ec2', label: 'payments-api-prod-01', kind: 'EC2', risk: 'MEDIUM', x: 260, y: 200, note: 'IMDSv1 enabled' },
  { id: 'sg', label: 'sg-0a41c9e2', kind: 'Security Group', risk: 'HIGH', x: 260, y: 300, note: 'SSH open to 0.0.0.0/0' },
  { id: 'rds', label: 'orders-db-primary', kind: 'RDS', risk: 'LOW', x: 260, y: 400, note: 'Encrypted, private subnet' },
  { id: 'iam', label: 'svc-payments-deploy', kind: 'IAM', risk: 'HIGH', x: 540, y: 200, note: 'Wildcard permissions' },
  { id: 's3', label: 'prod-customer-data-exports', kind: 'S3', risk: 'CRITICAL', x: 540, y: 330, note: 'Public access enabled' },
  { id: 'fn', label: 'etl-nightly-transform', kind: 'Lambda', risk: 'LOW', x: 0, y: 330, note: 'Writes to S3' },
]
export const graphEdges: [string, string][] = [['net', 'alb'], ['alb', 'ec2'], ['ec2', 'sg'], ['sg', 'rds'], ['iam', 'ec2'], ['iam', 's3'], ['fn', 's3']]
