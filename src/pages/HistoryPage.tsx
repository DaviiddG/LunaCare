import { useState } from 'react'
import { Link } from 'react-router-dom'
import { format } from 'date-fns'
import { es } from 'date-fns/locale'
import { ArrowLeft } from 'lucide-react'
import { useJournal } from '../hooks/useJournal'
import { useBabies } from '../hooks/useBabies'
import { kinds, names, type Activity, type Kind } from '../lib/journal'
import { ActivityList, Retry } from '../components/JournalUI'
import './journal.css'

export function HistoryPage() {
  const { selectedBaby } = useBabies()
  const { items, now, loading, error, retry } = useJournal()
  const [filter, setFilter] = useState<Kind | 'all'>('all')
  const [limit, setLimit] = useState(30)
  const rows = filter === 'all' ? items : items.filter(row => row.kind === filter)
  const grouped = new Map<string, Activity[]>()
  for (const row of rows.slice(0, limit)) {
    const date = format(row.time, "EEEE, d 'de' MMMM 'de' yyyy", { locale: es })
    if (!grouped.has(date)) grouped.set(date, [])
    grouped.get(date)!.push(row)
  }
  return <div className="lc-history">
    <div className="history-controls">
    <Link to="/" className="lc-text"><ArrowLeft size={16} />Volver al inicio</Link>
    <h1>Historial de {selectedBaby?.name}</h1>
    <div role="group" aria-label="Filtrar actividades" className="lc-filter">
      {(['all', ...kinds] as const).map(kind => <button key={kind} aria-pressed={filter === kind} onClick={() => { setFilter(kind); setLimit(30) }}>
        {kind === 'all' ? 'Todo' : names[kind]}
      </button>)}
    </div>
    </div>
    <div className="history-results">
    {error ? <Retry retry={retry} /> : loading ? <p className="lc-quiet" role="status">Cargando registros…</p> :
      !rows.length && <p className="lc-quiet">No hay registros para esta selección.</p>}
    {Array.from(grouped, ([day, entries]) => <section className="lc-card" key={day}>
      <h2 className="lc-title">{day}</h2>
      <ActivityList items={entries} now={now} full />
    </section>)}
    {limit < rows.length && <button className="lc-button mx-auto" onClick={() => setLimit(limit + 30)}>Ver más registros</button>}
    </div>
  </div>
}
