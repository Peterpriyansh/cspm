import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { Bell } from 'lucide-react'
import { useScope } from '@/app/providers/ScopeProvider'
import { getNotifications } from '@/services/notificationService'
import { SeverityBadge } from '@/components/ui/SeverityBadge'

export function NotificationMenu() {
  const { selectedAccountId } = useScope()
  const { data = [] } = useQuery({
    queryKey: ['notifications', selectedAccountId],
    queryFn: () => getNotifications(selectedAccountId),
  })
  const [read, setRead] = useState<string[]>([])
  const [open, setOpen] = useState(false)
  const unread = data.filter((n) => !read.includes(n.id)).length
  return (
    <div className="menu-wrap" onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false) }}>
      <button className="icon-btn" aria-label={`Notifications, ${unread} unread`} aria-expanded={open} onClick={() => setOpen(!open)}>
        <Bell size={18} />{unread > 0 && <span className="dot">{unread}</span>}
      </button>
      {open && (
        <div className="dropdown" role="menu">
          <div className="dropdown__group row" style={{ justifyContent: 'space-between' }}>Notifications
            {data.length > 0 && <button className="link-btn" onClick={() => setRead(data.map((n) => n.id))}>Mark all read</button>}</div>
          {data.length === 0 ? (
            <div className="dropdown__item hint" style={{ padding: '12px 14px' }}>No active alerts or findings</div>
          ) : (
            data.map((n) => (
              <Link key={n.id} to={n.to} className="dropdown__item" style={{ opacity: read.includes(n.id) ? 0.55 : 1 }} onClick={() => { setRead([...read, n.id]); setOpen(false) }}>
                <span><SeverityBadge severity={n.severity} /> {n.title}</span><span className="hint">{n.time}</span>
              </Link>
            ))
          )}
        </div>
      )}
    </div>
  )
}
