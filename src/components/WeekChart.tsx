import { useState, type CSSProperties } from 'react'
import { format } from 'date-fns'
import { es } from 'date-fns/locale'
import { ArrowUpRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import { formatMinutes, type Day } from '../lib/journal'
import { Segmented } from './Segmented'

const metrics = ['Sueño', 'Tomas', 'Pañales'] as const

export function WeekChart({ days }: { days: Day[] }) {
  const [metric, select] = useState<typeof metrics[number]>('Sueño')
  const values = days.map(day => metric === 'Sueño' ? day.sleep : metric === 'Tomas' ? day.diet + day.bottle : day.diapers)
  const peak = Math.max(1, ...values)
  const total = values.reduce((a,b) => a + b, 0)
  const label = (value: number) => metric === 'Sueño' ? formatMinutes(value) : String(value)
  return <section className="lc-card week-glance" data-metric={metric}>
    <div className="lc-row">
      <h2 className="lc-title">Últimos 7 días</h2>
      <Link to="/reports" aria-label="Ver reportes" className="lc-text">Reportes <ArrowUpRight size={17} /></Link>
    </div>
    <Segmented className="week-pick" label="Métrica semanal" options={metrics} value={metric} onChange={select} />
    <p className="sr-only" aria-live="polite">{metric} en los últimos siete días, {label(total)} en total</p>
    <ul className="week-chart">
      {days.map(({date}, i) => {
        const today = i === days.length - 1
        return <li className="week-bar" key={+date} data-current={today}>
          <span className="sr-only">{today ? 'Hoy' : format(date, 'EEEE', { locale: es })}, {label(values[i])}</span>
          <div aria-hidden="true">
            <span className="week-value">{metric === 'Sueño'
              ? Math.floor(values[i] / 60) + 'h' + String(values[i] % 60).padStart(2, '0')
              : label(values[i])}</span>
            <span className="week-fill" style={{ '--level': values[i] / peak, '--step': i } as CSSProperties}><i /></span>
          </div>
          <time aria-hidden="true" dateTime={format(date, 'yyyy-MM-dd')}>{today ? 'Hoy' : format(date, 'EEE', { locale: es })}</time>
        </li>
      })}
    </ul>
    {!total && <p className="week-empty">Sin registros de {metric.toLowerCase()} esta semana.</p>}
  </section>
}
