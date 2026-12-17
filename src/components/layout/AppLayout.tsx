import { lazy, Suspense, useEffect, useState } from 'react'
import { Link, NavLink, Navigate, Outlet, useLocation } from 'react-router-dom'
import { Bell, ChartNoAxesColumn, History, House, LogOut, Settings, Sparkles } from 'lucide-react'
import { useAuth } from '../../hooks/useAuth'
import { useBabies } from '../../hooks/useBabies'
import { dbHelpers } from '../../lib/db'
import { exitDemo, isDemo, isLocal, preferences } from '../../lib/demo'
import { Brand } from '../Brand'
import { AnimatedThemeToggler } from '../AnimatedThemeToggler'
import { NotificationSidebar } from '../NotificationSidebar'
import './shell.css'

const Chat = lazy(async () => ({ default: (await import('../LunaChatModal')).LunaChatModal }))

function Navigation({ openChat }: { openChat: () => void }) {
  const [showNotices, setShowNotices] = useState(false)
  const [unread, setUnread] = useState(0)
  return <>
    <header className="lc-header">
      <div className="lc-bar">
        <Link to="/" aria-label="LunaCare, inicio"><Brand /></Link>
        <nav className="lc-nav" aria-label="Principal">
          <NavLink end to="/"><House />Inicio</NavLink>
          <NavLink to="/history"><History />Historial</NavLink>
          <button className="lc-chat" onClick={openChat}><Sparkles />Luna</button>
          <NavLink to="/reports"><ChartNoAxesColumn />Reportes</NavLink>
          <NavLink to="/settings"><Settings />Ajustes</NavLink>
        </nav>
        <div className="lc-tools">
          <AnimatedThemeToggler className="lc-round" />
          <button className="lc-round" aria-label={unread ? 'Notificaciones sin leer' : 'Notificaciones'} onClick={() => setShowNotices(true)}>
            <Bell size={20} />{unread > 0 && <i />}
          </button>
          {isDemo && <button className="lc-mode" onClick={exitDemo} title="Salir y volver al acceso" aria-label={isLocal ? 'Salir del modo local' : 'Salir de la demo'}>
            {isLocal ? 'Local' : 'Demo'}<LogOut size={15} />
          </button>}
        </div>
      </div>
    </header>
    <NotificationSidebar isOpen={showNotices} onClose={() => setShowNotices(false)} onUnreadChange={setUnread} />
  </>
}

export function AppLayout() {
  const { user } = useAuth()
  const [chat, setChat] = useState(false)
  const { pathname } = useLocation()
  const { loading, error, fetchBabies, selectedBaby } = useBabies()
  const mainPage = ['/', '/history', '/reports'].includes(pathname)

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])

  useEffect(() => {
    if (!user) return
    let active = true
    const role = user.user_metadata?.role
    if (role) document.documentElement.dataset.role = role
    dbHelpers.getUserSettings(user.id).then(({ data }) => {
      if (!active || !data) return
      for (const key of ['luna_icon', 'luna_profile', 'luna_frequency', 'luna_voice'] as const) {
        if (data[key]) preferences.setItem(key, data[key])
      }
      window.dispatchEvent(new Event('luna-settings-updated'))
    })
    return () => {
      active = false
      delete document.documentElement.dataset.role
    }
  }, [user])

  if (loading) return <main className="lc-state" role="status">Abriendo el diario…</main>
  if (error && pathname !== '/settings') return <main className="lc-state">
    <p role="alert">{error}</p><button className="lc-button" onClick={fetchBabies}>Reintentar</button>
    {isDemo ? <button onClick={exitDemo}>Salir</button> : <Link to="/settings">Ir a ajustes</Link>}
  </main>
  if (!['/add-baby', '/settings'].includes(pathname) && !selectedBaby) return <Navigate to="/add-baby" replace />
  if (!mainPage) return <Outlet key={pathname === '/settings' ? 'settings' : selectedBaby?.id} />

  return <div className="lc-shell">
    <Navigation openChat={() => setChat(true)} />
    <main className="lc-content"><Outlet /></main>
    {chat && <Suspense fallback={<div role="status" className="sr-only">Abriendo Luna…</div>}><Chat isOpen onClose={() => setChat(false)} /></Suspense>}
  </div>
}
