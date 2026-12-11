import { Info, TriangleAlert, OctagonAlert } from 'lucide-react'
import type { ReactNode } from 'react'
const ICON = { info: Info, warning: TriangleAlert, danger: OctagonAlert }
export function Alert({ variant = 'info', children }: { variant?: 'info' | 'warning' | 'danger'; children: ReactNode }) {
  const Icon = ICON[variant]
  return <div className={`alert alert--${variant}`} role={variant === 'danger' ? 'alert' : 'status'}><Icon size={16} aria-hidden="true" /><div>{children}</div></div>
}
