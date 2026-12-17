import { useState } from 'react'
import { Link } from 'react-router-dom'
import { format, isSameDay, startOfDay } from 'date-fns'
import { es } from 'date-fns/locale'
import { ArrowLeft, BookHeart, LayoutList } from 'lucide-react'
import { useJournal } from '../hooks/useJournal'
import { useBabies } from '../hooks/useBabies'
import { formatMinutes, kinds, names, sleepMinutesOn, type Activity, type Kind } from '../lib/journal'
import { ActivityList, Mark, Retry } from '../components/JournalUI'
import { DayRibbon } from '../components/DayRibbon'
import './journal.css'

export function HistoryPage() {
  const { selectedBaby } = useBabies()
  const { journal, items, now, loading, error, retry } = useJournal()
  const [filter, setFilter] = useState<Kind | 'all'>('all')
  const [limit, setLimit] = useState(30)
  const rows = filter === 'all' ? items : items.filter(row => row.kind === filter)
  // Finish the day that reaches the limit, so its totals match the rows below them.
  let visible = Math.min(limit, rows.length)
  while (visible && visible < rows.length && isSameDay(rows[visible].time, rows[visible - 1].time)) visible++
  const grouped = new Map<number, Activity[]>()
  for (const row of rows.slice(0, visible)) {
    const date = startOfDay(row.time).getTime()
    if (!grouped.has(date)) grouped.set(date, [])
    grouped.get(date)!.push(row)
  }
  const totals = (day: number, entries: Activity[]) => {
    const count = (kind: Kind) => entries.filter(row => row.kind === kind).length
    const feeds = count('diet') + count('bottle')
    const sleep = filter === 'all' || filter === 'sleep' ? sleepMinutesOn(journal.sleeps, new Date(day)) : 0
    return [
      sleep && formatMinutes(sleep) + ' de sueño',
      feeds && feeds + (feeds === 1 ? ' toma' : ' tomas'),
      count('solids') && count('solids') + (count('solids') === 1 ? ' comida' : ' comidas'),
      count('diapers') && count('diapers') + (count('diapers') === 1 ? ' pañal' : ' pañales'),
    ].flatMap(part => part ? part.replaceAll(' ', '\u00a0') : []).join(' · ')
  }
  return <div className="lc-history">
    <div className="history-controls">
    <Link to="/" className="lc-text"><ArrowLeft size={16} />Volver al inicio</Link>
    <h1>Historial de {selectedBaby?.name}</h1>
    <div role="group" aria-label="Filtrar actividades" className="lc-filter">
      {(['all', ...kinds] as const).map(kind => <button key={kind} aria-pressed={filter === kind} onClick={() => { setFilter(kind); setLimit(30) }}>
        {kind === 'all' ? <span className="lc-mark filter-all" aria-hidden="true"><LayoutList /></span> : <Mark kind={kind} />}
        {kind === 'all' ? 'Todo' : names[kind]}
        {!loading && !error && <small aria-hidden="true">{kind === 'all' ? items.length : items.filter(row => row.kind === kind).length}</small>}
      </button>)}
    </div>
    </div>
    <div className="history-results">
    {error ? <Retry retry={retry} /> : loading ? <p className="lc-quiet" role="status">Cargando registros…</p> :
      !rows.length && <div className="lc-card journal-empty"><BookHeart aria-hidden="true" />
        <h2>{filter === 'all' ? 'El diario está en blanco' : 'Sin registros de ' + names[filter].toLowerCase()}</h2>
        <p>{filter === 'all' ? 'Los cuidados que anotes aparecerán aquí, día por día.' : 'Elige otro cuidado o vuelve a «Todo».'}</p>
      </div>}
    {Array.from(grouped, ([day, entries]) => <section className="lc-card" key={day}>
      <div className="history-day">
        <h2 className="lc-title">{format(day, "EEEE, d 'de' MMMM 'de' yyyy", { locale: es })}</h2>
        <p>{totals(day, entries)}</p>
      </div>
      {filter === 'all' && <DayRibbon journal={journal} items={items} day={new Date(day)} now={now} />}
      <ActivityList items={entries} now={now} full />
    </section>)}
    {visible < rows.length && <button className="lc-button mx-auto" onClick={() => setLimit(limit + 30)}>Ver más registros</button>}
    </div>
  </div>
}
