import { Link, useOutletContext } from 'react-router-dom'
import { ArrowRight, CalendarDays, ChevronDown, MoonStar, Plus, BookHeart } from 'lucide-react'
import { format, startOfDay, subDays } from 'date-fns'
import { es } from 'date-fns/locale'
import { useBabies } from '../hooks/useBabies'
import { useJournal } from '../hooks/useJournal'
import { WeekChart } from '../components/WeekChart'
import { kinds, names, formatMinutes, since, reportDays, ribbonDay } from '../lib/journal'
import { preferences } from '../lib/demo'
import { ActivityList, Mark, Retry } from '../components/JournalUI'
import { WeatherCard } from '../components/WeatherCard'
import { DayRibbon } from '../components/DayRibbon'
import './journal.css'
import './dashboard.css'

export function Dashboard() {
  const { selectedBaby } = useBabies()
  const { journal, items, now, loading, error, retry } = useJournal()
  const { openProfiles } = useOutletContext<{ openProfiles: () => void }>()
  if (!selectedBaby) return null
  const { name, id } = selectedBaby
  const days = reportDays(startOfDay(subDays(now, 6)), now, now, journal, items)
  const today = days[6]
  const feeds = today.diet + today.bottle
  const diapers = today.diapers
  const sleepStart = preferences.getItem('sleep_start_' + id)
  const stats = [
    [formatMinutes(today.sleep), 'de sueño'],
    [feeds, feeds === 1 ? 'toma' : 'tomas'],
    [diapers, diapers === 1 ? 'pañal' : 'pañales'],
  ]
  return <div className="daily-board">
    <section className="lc-day" key={id} aria-label="Resumen de hoy">
      <img src="/nightlight.svg" alt="" className="lc-nightlight" />
      <div className="lc-date"><CalendarDays size={16} /><span className="lc-long-date">{format(now, "EEEE, d 'de' MMMM", { locale: es })}</span><span className="lc-short-date">{format(now, "EEE, d MMM", { locale: es })}</span></div>
      <h1>El día de <button aria-label={'Cambiar perfil de ' + name} aria-haspopup="dialog" onClick={openProfiles}>
        <span>{name}</span><ChevronDown size={24} /></button></h1>
      <div className="lc-totals">
        {stats.map(([value, label]) => <div key={label}>
          <strong key={loading || error ? 'pending' : value}>{loading || error ? '—' : value}</strong><span>{label}</span>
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
            <span><b>{names[kind]}</b><small>{running ? 'En curso' : error || loading ? '—' : recent ? since(recent.time, +now).replace(/(\d+) h (\d+) min/, '$1h $2m') : 'Sin registros'}</small></span>
            <Plus aria-hidden size={18} />
          </Link>
        })}
      </div>
    </section>

    <section className="lc-card recent-care">
        <div className="lc-row">
          <h2 className="lc-title">Actividad reciente</h2>
          <Link className="lc-text" to="/history">Ver todo <ArrowRight size={16} /></Link>
        </div>
        {error ? <Retry retry={retry} /> : loading ? <p className="lc-quiet" role="status">Cargando registros…</p> :
          items.length ? <>
            <DayRibbon journal={journal} items={items} day={ribbonDay(journal, items, now)} now={now} />
            <ActivityList items={items.slice(0, 3)} now={now} />
          </> :
            <div className="journal-empty"><BookHeart aria-hidden="true" />
              <h3>Aún no hay actividades</h3><p>Elige un cuidado para empezar el diario de {name}.</p>
            </div>}
      </section>
    <WeatherCard />
    {!loading && !error && <WeekChart days={days} />}
  </div>
}
