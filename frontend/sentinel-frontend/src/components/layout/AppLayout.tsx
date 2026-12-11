import { useState } from 'react'
import { NavLink, Outlet, useLocation, Navigate } from 'react-router-dom'
import { Menu, ShieldCheck, CheckCircle2 } from 'lucide-react'
import { useAuth } from '@/app/providers/AuthProvider'
import { GlobalSearch } from './GlobalSearch'
import { ScopeSelectors } from './ScopeSelectors'
import { NotificationMenu } from './NotificationMenu'
import { UserMenu } from './UserMenu'
import { NAV, ALL_ITEMS } from './nav'
import './layout.css'

export default function AppLayout() {
  const { isAuthenticated, user } = useAuth()
  const [open, setOpen] = useState(false)
  const location = useLocation()
  const { pathname } = location
  const current = ALL_ITEMS.find((i) => pathname.startsWith(i.path))

  // Require real authentication: if not logged in, redirect to /login
  if (!isAuthenticated || !user) {
    return <Navigate to="/login" replace state={{ from: location }} />
  }

  return (
    <div className="shell">
      <aside className={`sidebar ${open ? 'sidebar--open' : ''}`} aria-label="Primary">
        <div className="sidebar__brand">
          <ShieldCheck size={22} color="var(--color-accent, #4f8cff)" aria-hidden="true" />
          <span style={{ fontWeight: 700, letterSpacing: '-0.02em', marginLeft: 8 }}>Sentinel CSPM</span>
        </div>
        <nav>
          {NAV.map((s) => (
            <div key={s.section}>
              <h2 className="sidebar__section">{s.section}</h2>
              {s.items.map(({ label, path, icon: Icon }) => (
                <NavLink key={path} to={path} onClick={() => setOpen(false)} className={({ isActive }) => `navlink ${isActive ? 'navlink--active' : ''}`}>
                  <Icon size={16} aria-hidden="true" />{label}
                </NavLink>
              ))}
            </div>
          ))}
        </nav>
        <div className="sidebar__version" style={{ padding: '12px 16px', borderTop: '1px solid rgba(255, 255, 255, 0.08)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: '#4ade80', fontSize: 11, fontWeight: 600 }}>
            <span style={{ width: 6, height: 6, borderRadius: '50%', background: '#4ade80', display: 'inline-block' }} />
            PostgreSQL 17 · Live AWS
          </div>
          <div style={{ fontSize: 10, color: '#64748b', marginTop: 2 }}>v1.0 Capstone Edition</div>
        </div>
      </aside>
      {open && <div className="scrim" onClick={() => setOpen(false)} />}
      <div className="main">
        <header className="topbar">
          <button className="icon-btn menu-btn" aria-label="Open navigation" onClick={() => setOpen(true)}><Menu size={18} /></button>
          <nav aria-label="Breadcrumb" className="crumbs">Home / <strong>{current?.label ?? 'Page'}</strong></nav>
          <GlobalSearch />
          <ScopeSelectors />
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginLeft: 'auto' }}>
            <span style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 5,
              fontSize: 11,
              fontWeight: 600,
              padding: '3px 9px',
              borderRadius: 12,
              background: 'rgba(34, 197, 94, 0.1)',
              border: '1px solid rgba(34, 197, 94, 0.3)',
              color: '#4ade80'
            }}>
              <CheckCircle2 size={12} /> AWS Live
            </span>
            <NotificationMenu />
            <UserMenu />
          </div>
        </header>
        <main className="content"><Outlet key={pathname} /></main>
      </div>
    </div>
  )
}
