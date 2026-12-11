import { useState, type ReactNode } from 'react'
export function Dropdown({ label, children }: { label: string; children: ReactNode }) {
  const [open, setOpen] = useState(false)
  return (
    <div className="menu-wrap" onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false) }} onKeyDown={(e) => e.key === 'Escape' && setOpen(false)}>
      <button className="btn" aria-expanded={open} aria-haspopup="true" onClick={() => setOpen(!open)}>{label}</button>
      {open && <div className="popover">{children}</div>}
    </div>
  )
}
