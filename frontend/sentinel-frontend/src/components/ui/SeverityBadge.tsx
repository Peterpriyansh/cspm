import { OctagonAlert, TriangleAlert, CircleAlert, CircleArrowDown, Info } from 'lucide-react'
import type { Severity } from '@/types'
const ICONS = { CRITICAL: OctagonAlert, HIGH: TriangleAlert, MEDIUM: CircleAlert, LOW: CircleArrowDown, INFO: Info }
export function SeverityBadge({ severity }: { severity: Severity }) {
  const Icon = ICONS[severity]
  const k = severity.toLowerCase()
  return (
    <span className="badge" style={{ color: `var(--severity-${k})`, background: `var(--severity-${k}-bg)`, borderColor: `var(--severity-${k}-border)` }}>
      <Icon size={12} aria-hidden="true" />{severity}
    </span>
  )
}
