import { useId, type ReactNode } from 'react'
export function Tooltip({ text, children }: { text: string; children: ReactNode }) {
  const id = useId()
  return <span className="tip"><span tabIndex={0} aria-describedby={id}>{children}</span><span role="tooltip" id={id} className="tip__body">{text}</span></span>
}
