import type { KeyboardEvent } from 'react'
interface Props<T extends string> { tabs: { id: T; label: string }[]; value: T; onChange: (id: T) => void }
export function Tabs<T extends string>({ tabs, value, onChange }: Props<T>) {
  const onKey = (e: KeyboardEvent, i: number) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return
    const next = tabs[(i + (e.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length]
    onChange(next.id)
    ;(e.currentTarget.parentElement?.querySelector(`[data-tab="${next.id}"]`) as HTMLElement | null)?.focus()
  }
  return (
    <div className="tabs" role="tablist">
      {tabs.map((t, i) => <button key={t.id} data-tab={t.id} role="tab" aria-selected={value === t.id} tabIndex={value === t.id ? 0 : -1} className="tab" onClick={() => onChange(t.id)} onKeyDown={(e) => onKey(e, i)}>{t.label}</button>)}
    </div>
  )
}
