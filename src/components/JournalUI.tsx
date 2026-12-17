import { useEffect, useRef, type ReactNode } from 'react'
import { MoonStar, Heart, Soup, X } from 'lucide-react'
import { format } from 'date-fns'
import { names, since, type Activity, type Kind } from '../lib/journal'

function CareIcon({ kind }: { kind: Kind }) {
  if (kind === 'sleep') return <MoonStar />
  if (kind === 'diet') return <Heart />
  if (kind === 'solids') return <Soup />
  if (kind === 'diapers') return <svg viewBox="0 0 24 24">
    <path d="M3 4.5Q12 6 21 4.5C22 13 20 17 15 20H9C4 17 2 13 3 4.5Z" />
    <path d="M3 10h3M18 10h3M4 13q5 0 6 7M20 13q-5 0-6 7" />
  </svg>
  return <svg viewBox="0 0 24 24">
    <g transform="rotate(38 12 12)">
      <path d="M8.5 6Q8 5 10.5 4Q10 1.3 12 1.3T13.5 4Q16 5 15.5 6" />
      <rect x="6.5" y="6" width="11" height="3.3" rx="1.2" />
      <path d="M8.5 9.3Q8.5 11 7.5 12V20Q7.5 22.5 10 22.5H14Q16.5 22.5 16.5 20V12Q15.5 11 15.5 9.3M7.5 14H11M7.5 17H10" />
    </g>
  </svg>
}

export function Mark({ kind }: { kind: Kind }) {
  return <span aria-hidden="true" className={'lc-mark lc-' + kind}><CareIcon kind={kind} /></span>
}

export function ActivityList({ items, now, full = false }: { items: Activity[]; now: Date; full?: boolean }) {
  return <ul className="lc-list">{items.map(row => <li key={row.id} data-fresh={Math.abs(+now - row.time) < 60000}>
    <Mark kind={row.kind} />
    <div><strong>{names[row.kind]}</strong>
      <p>{row.detail}</p>
      {full && row.notes && <p className="lc-notes">{row.notes}</p>}
    </div>
    <div className="lc-when">
      <time dateTime={new Date(row.time).toISOString()}>{format(row.time, 'HH:mm')}</time>
      <p>{since(row.time, +now)}</p>
    </div>
  </li>)}</ul>
}

export function Dialog({ title, close, children }: { title: string; close: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const modal = ref.current!
    modal.showModal()
    return () => modal.close()
  }, [])
  return <dialog className="lc-dialog" aria-label={title} ref={ref} onCancel={close}
    onClick={e => { if (e.target === e.currentTarget) close() }}>
    <div onClick={e => e.stopPropagation()}>
      <div className="lc-row"><h2>{title}</h2><button className="lc-round" aria-label="Cerrar" onClick={close}><X size={20} /></button></div>
      {children}
    </div>
  </dialog>
}

export function Retry({ retry }: { retry: () => void }) {
  return <div className="lc-quiet"><p role="alert">No pudimos leer los registros.</p><button onClick={retry} className="lc-text">Volver a intentar</button></div>
}
