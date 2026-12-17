import { useState } from 'react'
import { Link } from 'react-router-dom'
import {
  addMonths, addWeeks, eachDayOfInterval, endOfMonth, endOfWeek, format,
  isSameDay, startOfDay, startOfMonth, startOfWeek,
} from 'date-fns'
import { es } from 'date-fns/locale'
import { ArrowRight, ChevronLeft, ChevronRight, Droplets, MoonStar, Utensils } from 'lucide-react'
import { useBabies } from '../hooks/useBabies'
import { useJournal } from '../hooks/useJournal'
import { Retry } from '../components/JournalUI'
import { formatMinutes, names, sleepMinutesOn, type Activity, type Journal } from '../lib/journal'
import './reports.css'

type Period = 'Semana' | 'Mes'
type Day = { date: Date; sleep: number; diet: number; bottle: number; solids: number; diapers: number }
const week = { weekStartsOn: 1 } as const
const dateRange = new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'short', year: 'numeric' })

function reportDays(start: Date, end: Date, now: Date, journal: Journal, items: Activity[]) {
  // Sleep can straddle two days. Other events belong to a single local day.
  const cutoff = Math.min(end.getTime(), now.getTime())
  const sleeps = journal.sleeps.filter(row =>
    Date.parse(row.end_time) > start.getTime() && Date.parse(row.start_time) <= cutoff
  ).map(row => Date.parse(row.end_time) > now.getTime() ? { ...row, end_time: now.toISOString() } : row)

  const days: Day[] = eachDayOfInterval({ start, end }).map(date => ({
    date, sleep: sleepMinutesOn(sleeps, date), diet: 0, bottle: 0, solids: 0, diapers: 0,
  }))
  const byDate = new Map(days.map(day => [day.date.getTime(), day]))
  for (const { kind, time } of items) {
    if (kind === 'sleep' || time < start.getTime() || time > cutoff) continue
    const day = byDate.get(startOfDay(time).getTime())
    if (day) day[kind]++
  }
  return days
}

function Bars({ days, field, now }: { days: Day[]; field: 'sleep' | 'diapers'; now: Date }) {
  const max = Math.max(...days.map(day => day[field]))
  if (!max) return <p className="report-missing">Sin registros en este periodo</p>

  // The table below exposes the precise values without relying on a tooltip.
  return <div className="report-chart" aria-hidden="true">
    <div className="report-scale">
      <span>{field === 'sleep' ? formatMinutes(max) : max}</span><span>0</span>
    </div>
    <div className="report-bars">
      {days.map(({ date, [field]: value }, i) => {
        const tick = (i % 7 === 0 && days.length - i > 3) || i === days.length - 1
        const label = days.length === 7 ? format(date, 'EEEEEE', { locale: es }) : tick ? i + 1 : ''
        return <div className="report-column" key={date.getTime()} data-today={isSameDay(date, now)}>
          <span style={{ height: value / max * 100 + '%' }} />
          <small>{label}</small>
        </div>
      })}
    </div>
  </div>
}

function Summary({ days, now }: { days: Day[]; now: Date }) {
  const recorded = days.filter(d => d.sleep || d.diapers || d.diet || d.bottle || d.solids).reverse()
  if (!recorded.length) return <p className="lc-card report-state" role="status">No hay registros en este periodo.</p>

  const total = (key: Exclude<keyof Day, 'date'>) => days.reduce((sum, day) => sum + day[key], 0)
  const meals = total('diet') + total('bottle') + total('solids')
  const changes = total('diapers')
  return <>
    <div className="report-overview">
      <section className="lc-card">
        <h2><MoonStar aria-hidden="true" />Sueño</h2>
        <p className="report-total">{formatMinutes(total('sleep'))}</p>
        <Bars days={days} field="sleep" now={now} />
      </section>

      <section className="lc-card">
        <h2><Utensils aria-hidden="true" />Alimentación</h2>
        <p className="report-total">{meals} <span>{meals === 1 ? 'registro' : 'registros'}</span></p>
        <dl className="report-feeds">
          {(['diet', 'bottle', 'solids'] as const).map(kind => {
            const count = total(kind)
            return <div key={kind}>
              <dt>{names[kind]}</dt>
              <dd><span aria-hidden="true"><span style={{ width: count / (meals || 1) * 100 + '%' }} /></span>{count}</dd>
            </div>
          })}
        </dl>
      </section>

      <section className="lc-card">
        <h2><Droplets aria-hidden="true" />Pañales</h2>
        <p className="report-total">{changes} <span>{changes === 1 ? 'cambio' : 'cambios'}</span></p>
        <Bars days={days} field="diapers" now={now} />
      </section>
    </div>

    <section className="lc-card report-daily">
      <div>
        <h2 id="daily-title">Detalle por día</h2>
        <Link to="/history">Ver historial <ArrowRight size={16} aria-hidden="true" /></Link>
      </div>
      <table aria-labelledby="daily-title" aria-describedby="daily-note">
        <thead><tr>
          <th scope="col">Día</th><th scope="col">Sueño</th><th scope="col">Tomas</th>
          <th scope="col">Sólidos</th><th scope="col">Pañales</th>
        </tr></thead>
        <tbody>{recorded.map(d => <tr key={d.date.getTime()}>
          <th scope="row"><time dateTime={format(d.date, 'yyyy-MM-dd')}>
            {isSameDay(d.date, now) ? 'Hoy' : format(d.date, 'd MMM', { locale: es })}
          </time></th>
          <td>{d.sleep ? formatMinutes(d.sleep) : '—'}</td>
          <td>{d.diet + d.bottle}</td><td>{d.solids}</td><td>{d.diapers}</td>
        </tr>)}</tbody>
      </table>
      <p id="daily-note">Solo se muestran días con registros. Las tomas incluyen lactancia y biberón.</p>
    </section>
  </>
}

export function ReportsPage() {
  const { selectedBaby } = useBabies()
  const { journal, items, now, loading, error, retry } = useJournal()
  const [period, setPeriod] = useState<Period>('Semana')
  const [offset, setOffset] = useState(0)
  const weekly = period === 'Semana'
  const start = weekly ? addWeeks(startOfWeek(now, week), offset) : addMonths(startOfMonth(now), offset)
  const end = weekly ? endOfWeek(start, week) : endOfMonth(start)
  const label = weekly ? dateRange.formatRange(start, end) : format(start, 'MMMM yyyy', { locale: es })

  return <div className="reports">
    <div className="report-heading">
      <div className="report-title">
        <h1>Reportes</h1>
        <p>{selectedBaby?.name}</p>
      </div>
      <div className="report-interval">
        <button type="button" aria-label={period + ' anterior'} onClick={() => setOffset(i => i - 1)}>
          <ChevronLeft size={19} aria-hidden="true" />
        </button>
        <span aria-live="polite" aria-atomic="true">{label}</span>
        <button type="button" aria-label={period + ' siguiente'} disabled={offset === 0} onClick={() => setOffset(i => i + 1)}>
          <ChevronRight size={19} aria-hidden="true" />
        </button>
      </div>
      <div className="report-period" role="group" aria-label="Periodo del reporte">
        {(['Semana', 'Mes'] as const).map(option => (
          <button type="button" key={option} aria-pressed={period === option}
            onClick={() => { setPeriod(option); setOffset(0) }}>{option}</button>
        ))}
      </div>
    </div>

    {loading ? <p role="status" className="lc-card report-state">Cargando registros…</p>
      : error ? <Retry retry={retry} />
      : <Summary days={reportDays(start, end, now, journal, items)} now={now} />}
  </div>
}
