import { useState, type CSSProperties } from 'react'
import { Link } from 'react-router-dom'
import {
  addMonths, addWeeks, endOfMonth, endOfWeek, format,
  isSameDay, startOfMonth, startOfWeek,
} from 'date-fns'
import { es } from 'date-fns/locale'
import { ArrowRight, BookHeart, ChevronLeft, ChevronRight } from 'lucide-react'
import { useBabies } from '../hooks/useBabies'
import { useJournal } from '../hooks/useJournal'
import { Mark, Retry } from '../components/JournalUI'
import { Segmented } from '../components/Segmented'
import { SleepStrip } from '../components/DayRibbon'
import { completeDayAverage, diaryStart, formatMinutes, names, reportDays, type Activity, type Day, type Journal } from '../lib/journal'
import './journal.css'
import './reports.css'

const periods = ['Semana', 'Mes'] as const
type Period = typeof periods[number]
const week = { weekStartsOn: 1 } as const
const decimal = new Intl.NumberFormat('es', { maximumFractionDigits: 1 })
const clock = (minutes: number) => Math.floor(minutes / 60) + 'h' + String(minutes % 60).padStart(2, '0')
const dateRange = new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'short', year: 'numeric' })

function Bars({ days, field, now }: { days: Day[]; field: 'sleep' | 'diapers'; now: Date }) {
  const max = Math.max(...days.map(day => day[field]))
  const short = days.length === 7
  if (!max) return <p className="report-missing">Sin registros en este periodo</p>

  // The table below exposes the precise values without relying on a tooltip.
  return <div className={'report-chart lc-' + field} data-short={short} aria-hidden="true">
    {!short && <div className="report-scale">
      <span>{field === 'sleep' ? formatMinutes(max) : max}</span><span>0</span>
    </div>}
    <div className="report-bars">
      {days.map(({ date, [field]: value }, i) => {
        const tick = (i % 7 === 0 && days.length - i > 3) || i === days.length - 1
        const label = short ? format(date, 'EEEEEE', { locale: es }) : tick ? i + 1 : ''
        const amount = field === 'sleep' ? formatMinutes(value) : value
        return <div className="report-column" key={date.getTime()} data-today={isSameDay(date, now)}
          title={value ? format(date, "d 'de' MMMM", { locale: es }) + ' · ' + amount : undefined}>
          {short && value > 0 && <b>{field === 'sleep' ? clock(value) : value}</b>}
          <i style={{ '--level': value / max, '--step': i } as CSSProperties} />
          <small>{label}</small>
        </div>
      })}
    </div>
  </div>
}

function Summary({ days, now, journal, items }: { days: Day[]; now: Date; journal: Journal; items: Activity[] }) {
  const recorded = days.filter(d => d.sleep || d.diapers || d.diet || d.bottle || d.solids).reverse()
  if (!recorded.length) return <div className="lc-card journal-empty report-empty" role="status"><BookHeart aria-hidden="true" />
    <h2>No hay registros en este periodo</h2><p>Prueba con otra fecha o anota un cuidado desde el inicio.</p>
  </div>

  const total = (key: Exclude<keyof Day, 'date'>) => days.reduce((sum, day) => sum + day[key], 0)
  const meals = total('diet') + total('bottle') + total('solids')
  const changes = total('diapers')
  const start = diaryStart(journal, items)
  const average = (value: (day: Day) => number, show: (value: number) => string) => {
    const result = completeDayAverage(days, now, start, value)
    return result !== null && <p className="report-average">Promedio por día completo <b>{show(result)}</b></p>
  }
  return <>
    <div className="report-overview">
      <section className="lc-card">
        <h2><Mark kind="sleep" />Sueño</h2>
        <p className="report-total">{formatMinutes(total('sleep'))}</p>
        {average(day => day.sleep, value => formatMinutes(Math.round(value)))}
        <Bars days={days} field="sleep" now={now} />
      </section>

      <section className="lc-card">
        <h2><Mark kind="bottle" />Alimentación</h2>
        <p className="report-total">{meals} <span>{meals === 1 ? 'registro' : 'registros'}</span></p>
        {average(day => day.diet + day.bottle + day.solids, value => decimal.format(value))}
        <dl className="report-feeds">
          {(['diet', 'bottle', 'solids'] as const).map(kind => {
            const count = total(kind)
            return <div key={kind} className={'lc-' + kind}>
              <dt>{names[kind]}</dt>
              <dd><span aria-hidden="true"><i style={{ '--level': count / (meals || 1) } as CSSProperties} /></span>{count}</dd>
            </div>
          })}
        </dl>
      </section>

      <section className="lc-card">
        <h2><Mark kind="diapers" />Pañales</h2>
        <p className="report-total">{changes} <span>{changes === 1 ? 'cambio' : 'cambios'}</span></p>
        {average(day => day.diapers, value => decimal.format(value))}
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
          <th scope="col">Día</th>
          <td className="report-rhythm" aria-hidden="true"><div>{[0, 6, 12, 18, 24].map(tick => <span key={tick}>{tick} h</span>)}</div></td>
          <th scope="col">Sueño</th><th scope="col">Tomas</th>
          <th scope="col">Sólidos</th><th scope="col">Pañales</th>
        </tr></thead>
        <tbody>{recorded.map(d => <tr key={d.date.getTime()}>
          <th scope="row"><time dateTime={format(d.date, 'yyyy-MM-dd')}>
            {isSameDay(d.date, now) ? 'Hoy' : format(d.date, 'd MMM', { locale: es })}
          </time></th>
          <td className="report-rhythm" aria-hidden="true"><SleepStrip journal={journal} day={d.date} now={now} /></td>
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
      <Segmented className="report-period" label="Periodo del reporte" options={periods} value={period}
        onChange={option => { setPeriod(option); setOffset(0) }} />
    </div>

    {loading ? <p role="status" className="lc-card report-state">Cargando registros…</p>
      : error ? <Retry retry={retry} />
      : <Summary days={reportDays(start, end, now, journal, items)} now={now} journal={journal} items={items} />}
  </div>
}
