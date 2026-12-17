import { useState, type CSSProperties, type PointerEvent } from 'react'
import { format, isSameDay, subDays } from 'date-fns'
import { MoonStar, Sun } from 'lucide-react'
import { dayRibbon, formatMinutes, names, type Activity, type Journal, type RibbonMark, type RibbonSleep } from '../lib/journal'
import './day-ribbon.css'

type Props = { journal: Journal; items: Activity[]; day: Date; now: Date }
type Active = { lane: string; id: string; clock: string; label: string }

const percent = (value: number) => value * 100 + '%'
const hour = (time: number) => format(time, 'HH:mm')
const count = (total: number, one: string, many: string) => total + ' ' + (total === 1 ? one : many)

function block({ from, to }: RibbonSleep, index: number) {
  return { left: percent(from), width: percent(to - from), '--step': index } as CSSProperties
}

// A day at a glance. The activity list next to it exposes the same values as text.
export function DayRibbon({ journal, items, day, now }: Props) {
  const [active, setActive] = useState<Active>()
  const { sleeps, marks, now: current } = dayRibbon(journal, items, day, now)
  const meals = marks.filter(mark => mark.kind !== 'diapers')
  const changes = marks.filter(mark => mark.kind === 'diapers')
  const title = 'Ritmo ' + (current !== null ? 'de hoy' : isSameDay(day, subDays(now, 1)) ? 'de ayer' : 'del día')
  const summary = [count(sleeps.length, 'sueño', 'sueños'), count(meals.length, 'comida', 'comidas'),
    count(changes.length, 'pañal', 'pañales')].join(', ')

  // Pick the closest moment in the lane, so small marks are easy to reach with a finger.
  function inspect(event: PointerEvent<HTMLDivElement>, lane: string, row: RibbonMark[] | RibbonSleep[]) {
    const { left, width } = event.currentTarget.getBoundingClientRect()
    const x = (event.clientX - left) / width
    const distance = (item: RibbonMark | RibbonSleep) => 'at' in item
      ? Math.abs(item.at - x) : Math.max(0, item.from - x, x - item.to)
    const [closest] = [...row].sort((a, b) => distance(a) - distance(b))
    if (!closest) return setActive(undefined)
    setActive('at' in closest
      ? { lane, id: closest.id, clock: hour(closest.time), label: names[closest.kind] + ' · ' + closest.detail }
      : { lane, id: closest.id, clock: hour(closest.start) + '–' + hour(closest.end),
        label: names.sleep + ' · ' + formatMinutes(Math.round((closest.end - closest.start) / 60000)) })
  }

  const dots = (row: RibbonMark[], lane: string) => row.map((mark, index) =>
    <i key={mark.id} className={'ribbon-dot lc-' + mark.kind} data-active={active?.lane === lane && active.id === mark.id}
      style={{ left: percent(mark.at), '--step': index } as CSSProperties} />)

  return <div className="ribbon" role="img" aria-label={title + ' en 24 horas: ' + summary + '.'}
    onPointerLeave={() => setActive(undefined)}>
    <p className="ribbon-readout" aria-hidden="true">
      {active ? <><b>{active.clock}</b>{active.label}</>
        : <>{current !== null && <b>{hour(now.getTime())}</b>}{title}</>}
    </p>
    <div className="ribbon-lanes" aria-hidden="true" data-today={current !== null}
      style={{ '--now': current ?? 1 } as CSSProperties}>
      <span>Sueño</span>
      <div className="ribbon-lane lc-sleep" onPointerMove={event => inspect(event, 'sleep', sleeps)} onPointerDown={event => inspect(event, 'sleep', sleeps)}>
        {sleeps.map((sleep, index) => <i key={sleep.id} className="ribbon-sleep"
          data-active={active?.lane === 'sleep' && active.id === sleep.id} style={block(sleep, index)} />)}
      </div>
      <span>Comidas</span>
      <div className="ribbon-lane" onPointerMove={event => inspect(event, 'meals', meals)} onPointerDown={event => inspect(event, 'meals', meals)}>{dots(meals, 'meals')}</div>
      <span>Pañales</span>
      <div className="ribbon-lane" onPointerMove={event => inspect(event, 'changes', changes)} onPointerDown={event => inspect(event, 'changes', changes)}>{dots(changes, 'changes')}</div>
      <div className="ribbon-axis">
        {[0, 6, 12, 18, 24].map(tick => <span key={tick} style={{ left: percent(tick / 24) }}>
          {tick === 0 ? <MoonStar /> : tick === 12 ? <Sun /> : null}{tick} h
        </span>)}
      </div>
    </div>
  </div>
}

// One-line version for tables. The neighbouring cell has the total.
export function SleepStrip({ journal, day, now }: Omit<Props, 'items'>) {
  const { sleeps } = dayRibbon(journal, [], day, now)
  return <div className="ribbon-strip lc-sleep" aria-hidden="true">
    {sleeps.map((sleep, index) => <i key={sleep.id} className="ribbon-sleep" style={block(sleep, index)}
      title={hour(sleep.start) + '–' + hour(sleep.end)} />)}
  </div>
}
