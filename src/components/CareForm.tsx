import { useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowLeft, Check } from 'lucide-react'
import { useBabies } from '../hooks/useBabies'
import { useAuth } from '../hooks/useAuth'
import { type Kind, names } from '../lib/journal'
import { LunaDayCard } from './LunaDayCard'
import { Mark } from './JournalUI'
import '../pages/journal.css'
import './care.css'

type Save = (ids: { user_id: string; baby_id: string }) => Promise<{ data: unknown[] | null; error: unknown }>

export function CareForm({ kind, children, save, disabled, label }: {
  kind: Kind; children: ReactNode; save?: Save; disabled?: boolean; label?: string
}) {
  const navigate = useNavigate()
  const { selectedBaby } = useBabies()
  const { user } = useAuth()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(false)

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy || disabled || !user || !selectedBaby || !save) return
    setBusy(true)
    setError(false)
    try {
      const result = await save({ user_id: user.id, baby_id: selectedBaby.id })
      if (result.error || !result.data?.length) throw Error()
      window.dispatchEvent(new Event('luna-action-completed'))
      navigate('/', { replace: true })
    } catch {
      setError(true)
      setBusy(false)
    }
  }

  return <main className="lc-shell lc-care">
    <div className="care-wrap">
      <div className="lc-row">
        <button type="button" className="lc-text" onClick={() => navigate('/')}><ArrowLeft size={17}/>Volver al inicio</button>
        <Mark kind={kind} />
      </div>
      <h1>{kind === 'diapers' ? 'Cambio de pañal' : names[kind]}</h1>
      <LunaDayCard babyId={selectedBaby?.id} name={selectedBaby?.name} kind={kind} />
      <form onSubmit={submit} className="lc-card">
        <fieldset className="care-fields" disabled={busy}>{children}</fieldset>
        {error && <p role="alert">No pudimos confirmar el guardado. Revisa el historial antes de repetirlo.</p>}
        {save && <button className="lc-button care-save" disabled={busy || disabled} type="submit">
          <Check size={18} />{busy ? 'Guardando…' : label || 'Guardar'}
        </button>}
      </form>
    </div>
  </main>
}

export function Options<T extends string>({ title, options, value, choose, disabled = false }: {
  title: string; options: readonly T[]; value: string; choose: (option: T) => void; disabled?: boolean
}) {
  return <fieldset disabled={disabled} className="care-options">
    <legend>{title}</legend>
    <div>{options.map(option => <button type="button" key={option} aria-pressed={option === value}
      onClick={() => choose(option)}>{option}</button>)}</div>
  </fieldset>
}

export function Notes({ value, setValue, hint = 'Escribe una nota si lo necesitas' }: {
  value: string; setValue: (text: string) => void; hint?: string
}) {
  return <label>Notas <span>(opcional)</span>
    <textarea value={value} maxLength={1500} rows={2} placeholder={hint} onChange={e => setValue(e.target.value)} />
  </label>
}
