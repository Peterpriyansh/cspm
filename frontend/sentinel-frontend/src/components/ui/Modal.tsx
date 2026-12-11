import { useEffect, useRef, type ReactNode } from 'react'
interface Props { open: boolean; title: string; onClose: () => void; children: ReactNode; footer?: ReactNode }
export function Modal({ open, title, onClose, children, footer }: Props) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    ref.current?.focus()
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])
  if (!open) return null
  return (
    <>
      <div className="drawer-scrim" onClick={onClose} />
      <div ref={ref} tabIndex={-1} className="modal" role="dialog" aria-modal="true" aria-label={title}>
        <h2>{title}</h2><div>{children}</div>{footer && <div className="modal__foot">{footer}</div>}
      </div>
    </>
  )
}
