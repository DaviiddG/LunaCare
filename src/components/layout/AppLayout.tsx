import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { Link, NavLink, Navigate, Outlet, useLocation } from 'react-router-dom'
import { Check, ChevronDown, Plus, Bell, ChartNoAxesColumn, History, House, LogOut, Settings, Sparkles } from 'lucide-react'
import { useAuth } from '../../hooks/useAuth'
import { useBabies } from '../../hooks/useBabies'
import { dbHelpers } from '../../lib/db'
import { exitDemo, isDemo, isLocal, preferences } from '../../lib/demo'
import { babyAge } from '../../lib/age'
import { BabyAvatar } from '../BabyAvatar'
import { Dialog } from '../JournalUI'
import { Brand } from '../Brand'
import { AnimatedThemeToggler } from '../AnimatedThemeToggler'
import { NotificationSidebar } from '../NotificationSidebar'
import { Toast } from '../Toast'
import './shell.css'
import './desktop.css'

const Chat = lazy(async () => ({ default: (await import('../LunaChatModal')).LunaChatModal }))

const titles: Record<string, string> = {
  '/history': 'Historial', '/reports': 'Reportes', '/settings': 'Ajustes', '/add-baby': 'Añadir bebé',
  '/sleep': 'Sueño', '/diet': 'Lactancia', '/bottle': 'Biberón', '/diapers': 'Cambio de pañal', '/solids': 'Sólidos',
}

function Navigation({ openChat, openProfiles }: { openChat: () => void; openProfiles: () => void }) {
  const { selectedBaby } = useBabies()
  const [showNotices, setShowNotices] = useState(false)
  const [unread, setUnread] = useState(0)
  return <>
    <header className="lc-header">
      <div className="lc-bar">
        <Link to="/" aria-label="LunaCare, inicio"><Brand /></Link>
        {selectedBaby && <button className="side-profile" aria-haspopup="dialog" onClick={openProfiles}
          aria-label={[selectedBaby.name, babyAge(selectedBaby.birth_date), 'cambiar perfil'].filter(Boolean).join(', ')}>
          <span className="switch-face"><BabyAvatar photo={selectedBaby.avatar_url} gender={selectedBaby.gender} /></span>
          <span><b>{selectedBaby.name}</b><small>{babyAge(selectedBaby.birth_date)}</small></span>
          <ChevronDown size={17} />
        </button>}
        <nav className="lc-nav" aria-label="Principal">
          <NavLink end to="/"><House />Inicio</NavLink>
          <NavLink to="/history"><History />Historial</NavLink>
          <button className="lc-chat" aria-haspopup="dialog" onClick={openChat}><Sparkles />Luna</button>
          <NavLink to="/reports"><ChartNoAxesColumn />Reportes</NavLink>
          <NavLink to="/settings"><Settings />Ajustes</NavLink>
        </nav>
        <div className="lc-tools">
          <AnimatedThemeToggler className="lc-round" />
          <button className="lc-round lc-bell" aria-label={unread ? 'Notificaciones sin leer' : 'Notificaciones'} onClick={() => setShowNotices(true)}>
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
  return <><Toast /><Screens /></>
}

function Screens() {
  const { user } = useAuth()
  const [pick, setPick] = useState(false)
  const openProfiles = () => setPick(true)
  const [chat, setChat] = useState(false)
  const { pathname } = useLocation()
  const { loading, error, fetchBabies, selectedBaby, setSelectedBaby, babies } = useBabies()
  const mainPage = ['/', '/history', '/reports', '/settings'].includes(pathname)
  const content = useRef<HTMLElement>(null)
  const previous = useRef(pathname)

  useEffect(() => {
    document.title = (titles[pathname] ? titles[pathname] + ' · LunaCare' : 'LunaCare · Diario de tu bebé')
    if (previous.current === pathname) return
    previous.current = pathname
    window.scrollTo(0, 0)
    // A new screen starts at its content for keyboards and screen readers.
    content.current?.focus({ preventScroll: true })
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
  if (!mainPage) return <Outlet key={selectedBaby?.id} />

  return <div className="lc-shell diary-layout">
    <a className="lc-skip" href="#contenido" onClick={event => { event.preventDefault(); content.current?.focus() }}>Saltar al contenido</a>
    <Navigation openProfiles={openProfiles} openChat={() => setChat(true)} />
    <main className="lc-content" id="contenido" ref={content} tabIndex={-1}><Outlet context={{ openProfiles }} /></main>
    {pick && <Dialog title="Perfiles" close={() => setPick(false)}>
      <div className="lc-options">{babies.map(baby =>
        <button key={baby.id} aria-pressed={selectedBaby?.id === baby.id} onClick={() => { setSelectedBaby(baby); setPick(false) }}>
          <span className="switch-face"><BabyAvatar photo={baby.avatar_url} gender={baby.gender} /></span>
          <span className="flex-1">{baby.name}<small>{babyAge(baby.birth_date)}</small></span>
          {selectedBaby?.id === baby.id && <Check size={18} />}
        </button>)}
      </div>
      <Link className="lc-button" to="/add-baby" onClick={() => setPick(false)}><Plus size={18} />Añadir bebé</Link>
    </Dialog>}
    {chat && <Suspense fallback={<div role="status" className="sr-only">Abriendo Luna…</div>}><Chat isOpen onClose={() => setChat(false)} /></Suspense>}
  </div>
}
