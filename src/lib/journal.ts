import { eachDayOfInterval, startOfDay } from 'date-fns'

export const kinds = ['sleep', 'diet', 'bottle', 'diapers', 'solids'] as const
export type Kind = typeof kinds[number]
export const names: Record<Kind, string> = {
  sleep: 'Sueño', diet: 'Lactancia', bottle: 'Biberón', diapers: 'Pañal', solids: 'Sólidos',
}
type Entry = { id: string; created_at: string; observations?: string; notes?: string }
type Times = { start_time: string; end_time: string }
type Feed = Entry & { type: string; amount?: number; side?: string }
export type Journal = {
  sleeps: (Entry & Times)[]
  feeds: Feed[]
  changes: (Entry & { status: string })[]
  meals: (Entry & { foods: string[] | string; amount?: string })[]
}
export type Activity = { id: string; kind: Kind; time: number; detail: string; notes?: string }
export const empty: Journal = { sleeps: [], feeds: [], changes: [], meals: [] }

export function formatMinutes(minutes: number) {
  const hours = Math.floor(minutes / 60)
  return [hours ? hours + ' h' : '', minutes % 60 || !hours ? (minutes % 60) + ' min' : ''].filter(Boolean).join(' ')
}

// Use local calendar boundaries, including 23/25-hour days. Only count
// the overlap with this day and merge accidentally overlapping entries.
export function sleepMinutesOn(logs: Times[], day: Date) {
  const start = new Date(day).setHours(0, 0, 0, 0)
  const end = new Date(day).setHours(24, 0, 0, 0)
  const spans = logs.map(log => [
    Math.max(start, Date.parse(log.start_time)), Math.min(end, Date.parse(log.end_time)),
  ]).filter(([a, b]) => b > a).sort(([a], [b]) => a - b)
  let cursor = start
  let total = 0
  for (const [a, b] of spans) {
    total += Math.max(0, b - Math.max(cursor, a))
    cursor = Math.max(cursor, b)
  }
  return Math.round(total / 60000)
}

export function isNursing(type: string) {
  return ['breast', 'pecho', 'lactancia'].includes(type?.toLowerCase())
}

export function activities({ sleeps, feeds, changes, meals }: Journal) {
  const items: Activity[] = []
  const add = (row: Entry, kind: Kind, detail: string, time = Date.parse(row.created_at)) => {
    if (!Number.isFinite(time)) return
    items.push({ id: kind + '-' + row.id, kind, detail, time, notes: row.notes || row.observations })
  }
  for (const row of sleeps) {
    const end = Date.parse(row.end_time)
    const minutes = Math.round((end - Date.parse(row.start_time)) / 60000)
    if (minutes >= 0) add(row, 'sleep', formatMinutes(minutes), end)
  }
  for (const row of feeds) {
    const nursing = isNursing(row.type)
    const milk = row.type?.includes('formula') ? 'Fórmula' : row.type?.includes('breastmilk') ? 'Leche materna' : ''
    const amount = row.amount != null ? row.amount + (nursing ? ' min' : ' ml') : ''
    add(row, nursing ? 'diet' : 'bottle', [amount, milk].filter(Boolean).join(' · '))
  }
  for (const row of changes) add(row, 'diapers', row.status?.replace(/^Pipi/, 'Pipí').replace(/^Popo/, 'Popó') || 'Cambio de pañal')
  for (const row of meals) add(row, 'solids', [Array.isArray(row.foods) ? row.foods.join(', ') : row.foods,
    row.amount !== 'Varios' ? row.amount : ''].filter(Boolean).join(' · '))
  return items.sort((a, b) => b.time - a.time)
}

export function since(time: number, now: number) {
  const minutes = Math.floor((now - time) / 60000)
  if (minutes < 0) return 'Hora futura'
  if (!minutes) return 'Ahora'
  if (minutes >= 1440) return 'Hace ' + (minutes < 2880 ? '1 día' : Math.floor(minutes / 1440) + ' días')
  return 'Hace ' + formatMinutes(minutes)
}

export type Day = { date: Date; sleep: number; diet: number; bottle: number; solids: number; diapers: number }

export function reportDays(start: Date, end: Date, now: Date, journal: Journal, items: Activity[]) {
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
