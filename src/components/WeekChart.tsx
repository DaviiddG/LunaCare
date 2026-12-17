import { useState } from 'react'
import { format } from 'date-fns'
import { es } from 'date-fns/locale'
import { ArrowUpRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import { formatMinutes, type Day } from '../lib/journal'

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
    <div className="week-pick" role="group" aria-label="Métrica semanal">
      {metrics.map(option => <button key={option} aria-pressed={option === metric} onClick={() => select(option)}>{option}</button>)}
    </div>
    <div className="week-chart" aria-live="polite">
      <span className="sr-only">{metric} en los últimos siete días, {label(total)} en total</span>
      {days.map(({date}, i) => <div className="week-bar" key={+date} data-current={i === days.length - 1}>
        <div>
          <span className="week-value" title={label(values[i])}>{metric === 'Sueño'
            ? Math.floor(values[i] / 60) + 'h' + String(values[i] % 60).padStart(2, '0')
            : label(values[i])}</span>
          <span className="week-fill" style={{ transform: 'scaleY(' + (values[i] / peak) + ')' }} />
        </div>
        <time dateTime={format(date, 'yyyy-MM-dd')}>{i === days.length - 1 ? 'Hoy' : format(date, 'EEE', { locale: es })}</time>
      </div>)}
    </div>
    {!total && <p className="week-empty">Sin registros de {metric.toLowerCase()} esta semana.</p>}
  </section>
}
