import { useEffect, useRef, type ReactNode } from 'react'
import { X } from 'lucide-react'
import './drawer.css'
interface Props { open: boolean; title: string; onClose: () => void; children: ReactNode }
export function Drawer({ open, title, onClose, children }: Props) {
  const closeRef = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (!open) return
    closeRef.current?.focus()
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])
  if (!open) return null
  return (
    <>
      <div className="drawer-scrim" onClick={onClose} />
      <aside className="drawer" role="dialog" aria-modal="true" aria-label={title}>
        <header><h2>{title}</h2><button ref={closeRef} className="icon-btn" aria-label="Close" onClick={onClose}><X size={18} /></button></header>
        <div className="drawer__body">{children}</div>
      </aside>
    </>
  )
}
