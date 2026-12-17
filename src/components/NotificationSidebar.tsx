import { useEffect, useState } from 'react'
import { BellOff, CheckCheck, CircleAlert, CircleCheck, Info, Trash2 } from 'lucide-react'
import { useAuth } from '../hooks/useAuth'
import { dbHelpers } from '../lib/db'
import { since } from '../lib/journal'
import { Dialog } from './JournalUI'

interface Notice {
  id: string
  title: string
  message: string
  type: string
  is_read: boolean
  created_at: string
}

type Props = {
  isOpen: boolean
  onClose: () => void
  onUnreadChange: (count: number) => void
}

export function NotificationSidebar({ isOpen, onClose, onUnreadChange }: Props) {
  const { user } = useAuth()
  const [notices, setNotices] = useState<Notice[]>()
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const [refresh, setRefresh] = useState(0)

  useEffect(() => {
    if (!user) return
    let active = true
    dbHelpers.getNotifications(user.id).then(({ data, error }) => {
      if (!active) return
      if (error || !data) {
        setMessage('No pudimos consultar tus avisos.')
        return
      }
      setMessage('')
      setNotices(data)
      onUnreadChange(data.filter(n => !n.is_read).length)
    }).catch(() => {
      if (active) setMessage('No pudimos consultar tus avisos.')
    })
    return () => { active = false }
  }, [user, isOpen, onUnreadChange, refresh])

  if (!isOpen || !user) return null
  const update = async (action: 'delete' | 'read', id?: string) => {
    if (!notices || busy || (action === 'delete' && !window.confirm('¿Borrar todas las notificaciones?'))) return
    setBusy(true)
    try {
      const result = action === 'delete' ? await dbHelpers.deleteAllNotifications(user.id) :
        id ? await dbHelpers.markNotificationAsRead(id) : await dbHelpers.markAllNotificationsAsRead(user.id)
      if (result.error) throw result.error
      const next = action === 'delete' ? [] : notices.map(n => !id || n.id === id ? { ...n, is_read: true } : n)
      setNotices(next)
      onUnreadChange(next.filter(n => !n.is_read).length)
      setMessage('')
    } catch {
      setMessage('No pudimos guardar los cambios. Vuelve a consultar tus avisos.')
    } finally {
      setBusy(false)
    }
  }

  return <Dialog title="Notificaciones" close={onClose}>
    {message && <div className="lc-quiet"><p role="alert">{message}</p>
      <button className="lc-text" onClick={() => setRefresh(r => r + 1)}>Reintentar</button></div>}
    {!notices && !message && <p className="lc-quiet" role="status">Cargando avisos…</p>}
    {notices?.length === 0 && <div className="lc-quiet text-center"><BellOff className="mx-auto mb-4" />Aún no tienes notificaciones.</div>}
    {!!notices?.length && <>
      <div className="lc-options">{notices.map(n => {
        const Icon = n.type === 'success' ? CircleCheck : ['warning', 'error'].includes(n.type) ? CircleAlert : Info
        return <button key={n.id} className={n.is_read ? 'cursor-default' : 'bg-[var(--wash)]'} disabled={n.is_read || busy}
          onClick={() => update('read', n.id)}>
          <Icon size={19} />
          <span>{n.title}<small className="my-1">{n.message}</small>
            <small>{since(Date.parse(n.created_at), Date.now())}</small>
          </span>
        </button>
      })}</div>
      <div className="lc-row">
        <button className="lc-text disabled:opacity-50" disabled={busy || notices.every(n => n.is_read)} onClick={() => update('read')}>
          <CheckCheck size={16} />Leer todas
        </button>
        <button className="lc-text" style={{ color: 'var(--danger)' }} disabled={busy} onClick={() => update('delete')}>
          <Trash2 size={15} />Borrar todo
        </button>
      </div>
    </>}
  </Dialog>
}
