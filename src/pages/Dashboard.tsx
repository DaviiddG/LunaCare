import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, CalendarDays, Check, ChevronDown, MoonStar, Plus } from 'lucide-react'
import { differenceInCalendarDays, differenceInMonths, format, isSameDay, parseISO } from 'date-fns'
import { es } from 'date-fns/locale'
import { useBabies } from '../hooks/useBabies'
import { useJournal } from '../hooks/useJournal'
import { getBabyAvatarUrl, babyAvatarUrl } from '../lib/utils'
import { kinds, names, formatMinutes, since, sleepMinutesOn } from '../lib/journal'
import { preferences } from '../lib/demo'
import { ActivityList, Dialog, Mark, Retry } from '../components/JournalUI'
import { WeatherCard } from '../components/WeatherCard'
import './journal.css'

function age(birth: string, now: Date) {
  const date = parseISO(birth)
  const days = differenceInCalendarDays(now, date)
  if (!Number.isFinite(days) || days < 0) return ''
  const months = differenceInMonths(now, date)
  if (!months) return days === 0 ? 'Recién nacido' : days === 1 ? '1 día' : days + ' días'
  if (months < 24) return months === 1 ? '1 mes' : months + ' meses'
  return Math.floor(months / 12) + ' años'
}

export function Dashboard() {
  const { babies, selectedBaby, setSelectedBaby } = useBabies()
  const { journal, items, now, loading, error, retry } = useJournal()
  const [pick, setPick] = useState(false)
  if (!selectedBaby) return null
  const { name, id } = selectedBaby
  const today = items.filter(row => isSameDay(row.time, now))
  const feeds = today.filter(row => row.kind === 'diet' || row.kind === 'bottle').length
  const diapers = today.filter(row => row.kind === 'diapers').length
  const sleepStart = preferences.getItem('sleep_start_' + id)
  const stats = [
    [formatMinutes(sleepMinutesOn(journal.sleeps, now)), 'de sueño'],
    [feeds, feeds === 1 ? 'toma' : 'tomas'],
    [diapers, diapers === 1 ? 'pañal' : 'pañales'],
  ]
  return <>
    <section className="lc-day" aria-label="Resumen de hoy">
      <img src="/nightlight.svg" alt="" className="lc-nightlight" />
      <div className="lc-date"><CalendarDays size={16} /><span className="lc-long-date">{format(now, "EEEE, d 'de' MMMM", { locale: es })}</span><span className="lc-short-date">{format(now, "EEE, d MMM", { locale: es })}</span></div>
      <h1>El día de <button aria-label={'Cambiar perfil de ' + name} aria-haspopup="dialog" onClick={() => setPick(true)}>
        <span>{name}</span><ChevronDown size={24} /></button></h1>
      <div className="lc-totals">
        {stats.map(([value, label]) => <div key={label}>
          <strong>{loading || error ? '—' : value}</strong><span>{label}</span>
        </div>)}
      </div>
    </section>

    <section className="lc-register">
      <div className="lc-row">
        <h2 className="lc-title">Registrar actividad</h2>
        {sleepStart && <Link to="/sleep" className="lc-text"><MoonStar size={15} />Sueño en curso</Link>}
      </div>
      <div className="lc-actions">
        {kinds.map(kind => {
          const recent = items.find(item => item.kind === kind)
          const running = kind === 'sleep' && sleepStart
          return <Link key={kind} to={'/' + kind} className={'lc-action lc-' + kind}>
            <Mark kind={kind} />
            <span><b>{names[kind]}</b><small>{running ? 'En curso' : error || loading ? '—' : recent ? since(recent.time, +now) : 'Sin registros'}</small></span>
            <Plus aria-hidden size={18} />
          </Link>
        })}
      </div>
    </section>

    <div className="lc-columns">
      <section className="lc-card">
        <div className="lc-row">
          <h2 className="lc-title">Actividad reciente</h2>
          <Link className="lc-text" to="/history">Ver todo <ArrowRight size={16} /></Link>
        </div>
        {error ? <Retry retry={retry} /> : loading ? <p className="lc-quiet" role="status">Cargando registros…</p> :
          items.length ? <ActivityList items={items.slice(0, 4)} now={now} /> :
            <p className="lc-quiet">Aquí verás los últimos cuidados de {name}. Elige una actividad arriba para empezar.</p>}
      </section>
      <WeatherCard />
    </div>
    {pick && <Dialog title="Perfiles" close={() => setPick(false)}>
      <div className="lc-options">{babies.map(baby =>
        <button key={baby.id} aria-pressed={id === baby.id} onClick={() => { setSelectedBaby(baby); setPick(false) }}>
          <img src={getBabyAvatarUrl(baby.avatar_url, baby.name, baby.gender)} alt="" onError={e => { e.currentTarget.src = babyAvatarUrl(baby.name, baby.gender) }} />
          <span className="flex-1">{baby.name}<small>{age(baby.birth_date, now)}</small></span>
          {id === baby.id && <Check size={18} />}
        </button>)}
      </div>
      <Link className="lc-button" to="/add-baby"><Plus size={18} />Añadir bebé</Link>
    </Dialog>}
  </>
}
