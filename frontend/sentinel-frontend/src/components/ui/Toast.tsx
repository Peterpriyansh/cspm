import { createContext, useCallback, useContext, useState, type ReactNode } from 'react'
const Ctx = createContext<(msg: string) => void>(() => undefined)
// eslint-disable-next-line react-refresh/only-export-components
export const useToast = () => useContext(Ctx)
export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<{ id: number; msg: string }[]>([])
  const push = useCallback((msg: string) => {
    const id = Date.now() + Math.random()
    setItems((i) => [...i, { id, msg }])
    setTimeout(() => setItems((i) => i.filter((t) => t.id !== id)), 3500)
  }, [])
  return (
    <Ctx.Provider value={push}>
      {children}
      <div className="toasts" role="status" aria-live="polite">{items.map((t) => <div className="toast" key={t.id}>{t.msg}</div>)}</div>
    </Ctx.Provider>
  )
}
