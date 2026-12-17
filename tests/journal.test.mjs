import { test } from 'node:test'
import { strict as assert } from 'node:assert'
import { activities, empty, formatMinutes, reportDays, sleepMinutesOn, since } from '../src/lib/journal.ts'

test('el sueño se reparte entre los dos días y no se suma dos veces', () => {
  const logs = [
    { start_time: '2026-04-06T00:15', end_time: '2026-04-06T01:00' },
    { start_time: '2026-04-05T22:30', end_time: '2026-04-06T00:45' },
    { start_time: 'fecha incorrecta', end_time: '2026-04-05T23:30' },
    { start_time: '2026-04-05T20:00', end_time: '2026-04-05T14:00' },
  ]
  assert.equal(sleepMinutesOn(logs, new Date(2026,3,5)), 90)
  assert.equal(sleepMinutesOn(logs, new Date(2026,3,6)), 60)
  assert.equal(sleepMinutesOn(logs, new Date(2026,3,7)), 0)
})

test('la cronología separa minutos y mililitros, usa el fin del sueño y preserva las notas', () => {
  const rows = activities({ ...empty, feeds: [
    {id: 1, type: 'breast', amount: 20, created_at:'2026-04-05T11:00', observations:'izquierda'},
    {id: 2, type: 'bottle_formula', amount: 120, created_at:'2026-04-05T12:00'},
  ], sleeps: [{id:3, start_time:'2026-04-05T10:00', end_time:'2026-04-05T10:45', duration:'0h 45m', created_at:'2026-04-05T14:00'}] })
  assert.deepEqual(rows.map(x => x.detail), ['120 ml · Fórmula', '20 min', '45 min'])
  assert.equal(rows[1].notes, 'izquierda')
  assert.deepEqual(activities(empty), [])
})

test('tiempos legibles', () => {
  assert.equal(formatMinutes(0), '0 min')
  assert.equal(since(0, 7500000), 'Hace 2 h 5 min')
  assert.equal(since(0, 30000), 'Ahora')
})

test('el gráfico y los reportes cuentan siete días locales, sin anticipar registros futuros', () => {
  const journal = { ...empty, sleeps: [{ start_time:'2026-06-09T23:00', end_time:'2026-06-10T02:30' }] }
  const add = (kind, time) => ({ kind, time: new Date(time).getTime() })
  const now = new Date('2026-06-10T01:00')
  const days = reportDays(new Date('2026-06-04T00:00'), now, now, journal, [
    add('diapers','2026-06-03T23:59'), add('bottle','2026-06-04T00:00'),
    add('diet','2026-06-10T00:59'), add('solids','2026-06-10T01:01'),
  ])
  assert.equal(days.length, 7)
  assert.equal(days[0].bottle, 1)
  assert.equal(days[5].sleep, 60)
  assert.equal(days[6].sleep, 60)
  assert.equal(days[6].diet, 1)
  assert.equal(days[6].solids, 0)
  assert.equal(days.reduce((sum, day) => sum + day.diapers, 0), 0)
})
