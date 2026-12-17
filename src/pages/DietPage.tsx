import { useEffect, useState } from 'react'
import { Pause, Play } from 'lucide-react'
import { CareForm, Notes, Options } from '../components/CareForm'
import { dbHelpers } from '../lib/db'

const display = (seconds: number) => [Math.floor(seconds / 60), seconds % 60].map(s => String(s).padStart(2,'0')).join(':')
const sides = ['Izquierdo', 'Derecho'] as const
type Side = typeof sides[number]

export function DietPage() {
  const [times, setTimes] = useState({ Izquierdo: 0, Derecho: 0 })
  const [running, setRunning] = useState<{ side: Side; from: number }>()
  const [now, setNow] = useState(0)
  const [mode, setMode] = useState('Cronómetro')
  const [notes, setNotes] = useState('')

  useEffect(() => {
    if (!running) return
    const timer = setInterval(() => setNow(Date.now()), 500)
    return () => clearInterval(timer)
  }, [running])

  function read(side: Side, at = now) {
    return times[side] + (running?.side === side ? Math.max(0, Math.floor((at - running.from) / 1000)) : 0)
  }
  function toggle(side?: Side) {
    const at = Date.now()
    setNow(at)
    if (running) setTimes({ ...times, [running.side]: read(running.side, at) })
    setRunning(side && side !== running?.side ? { side, from: at } : undefined)
  }

  const total = read('Izquierdo') + read('Derecho')
  return <CareForm kind="diet" disabled={!total} label="Finalizar lactancia" detail={Math.max(1, Math.round(total / 60)) + ' min'}
    save={ids => {
      toggle()
      return dbHelpers.insertDiet({
        ...ids, type: 'breast', amount: Math.max(1, Math.round(total / 60)),
        observations: ('Izquierdo: ' + display(read('Izquierdo')) + ', Derecho: ' + display(read('Derecho')) + '. ' + notes).trim(),
      })
    }}>
    <Options title="Duración de la toma" options={['Cronómetro','Manual']} value={mode} choose={value => {
      if (mode !== value) { toggle(); setMode(value) }
    }} />
    <div className="care-sides">
      {sides.map(side => mode === 'Manual' ?
        <label key={side}>{side} (min)
          <input type="number" min={0} max={1440} inputMode="numeric" placeholder="Min"
            value={times[side] ? Math.max(1, Math.round(times[side] / 60)) : ''}
            onChange={e => setTimes({ ...times, [side]: Math.max(0, Math.min(1440, Math.floor(Number(e.target.value)))) * 60 })} />
        </label> :
        <button type="button" key={side} aria-pressed={running?.side === side} onClick={() => toggle(side)}>
          {running?.side === side ? <Pause size={20} /> : <Play size={20} />}
          <strong>{display(read(side))}</strong>{side}
        </button>)}
    </div>
    <div className="lc-row"><b>Total de la toma</b><strong>{display(total)}</strong></div>
    <Notes value={notes} setValue={setNotes} />
  </CareForm>
}
