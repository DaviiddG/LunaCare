import test from 'node:test'
import assert from 'node:assert/strict'
import { readIntent } from '../src/lib/lunaIntent.ts'
import { describeLast, describeWeek, localIdea } from '../src/lib/lunaAnswers.ts'
import { activities, completeDayAverage, dayRibbon, diaryStart, empty, ribbonDay } from '../src/lib/journal.ts'

const now = new Date(2026, 4, 20, 15, 20)
const at = (day, hour, minute = 0) => new Date(2026, 4, day, hour, minute).toISOString()
const journal = { ...empty,
  sleeps: [
    { id: 's1', start_time: at(19, 21), end_time: at(20, 5, 30), created_at: at(20, 5, 30) },
    { id: 's2', start_time: at(20, 13), end_time: at(20, 13, 55), created_at: at(20, 13, 55) },
  ],
  feeds: [
    { id: 'f1', type: 'bottle_formula', amount: 120, created_at: at(20, 14, 54) },
    { id: 'f2', type: 'breast', amount: 15, created_at: at(19, 11) },
  ],
  changes: [{ id: 'd1', status: 'Mojado', created_at: at(19, 10) }, { id: 'd2', status: 'Sucio', created_at: at(19, 16) }],
}
const items = activities(journal)

test('Luna distingue el último cuidado, la semana y el resumen del día', () => {
  assert.deepEqual(readIntent('¿Cuándo fue la última toma?'), { last: 'feeding' })
  assert.deepEqual(readIntent('¿A qué hora se despertó?'), { last: 'sleep' })
  assert.deepEqual(readIntent('¿Hace cuánto cambiamos el pañal?'), { last: 'diapers' })
  assert.deepEqual(readIntent('Resumen de la semana'), { week: 'day' })
  assert.deepEqual(readIntent('¿Cuánto ha dormido esta semana?'), { week: 'sleep' })
  assert.deepEqual(readIntent('¿Cuánto durmió hoy?'), { summary: 'sleep', yesterday: false })
  assert.deepEqual(readIntent('¿A qué hora comió ayer?'), { summary: 'feeding', yesterday: true })
})

test('las preguntas sobre bebés en general no se confunden con registros incompletos', () => {
  for (const question of ['¿Cuántas horas debe dormir un bebé de 8 meses?', '¿Cuándo empieza a comer sólidos?', '¿Es normal que duerma poco?']) {
    assert.deepEqual(readIntent(question), { general: true })
  }
})

test('los síntomas se responden en el dispositivo y remiten a profesionales', () => {
  for (const message of ['Tiene fiebre, ¿qué hago?', 'No despierta', 'Vomitó dos veces', '¿Qué dosis de paracetamol le doy?']) {
    const { answer, general } = readIntent(message)
    assert.equal(general, undefined)
    assert.match(answer, /pediatra/)
    assert.match(answer, /urgencias/)
  }
  assert.ok(readIntent('Temperatura 37.5 C').proposal)
  assert.ok(readIntent('Medicamento vitamina, 1 gota').proposal)
})

test('el último cuidado usa el registro más reciente del tipo pedido', () => {
  assert.equal(describeLast(items, 'feeding', now), 'El último registro de biberón fue hoy a las 14:54 (hace 26 min) · 120 ml · Fórmula.')
  assert.match(describeLast(items, 'diet', now), /lactancia fue ayer a las 11:00/)
  assert.match(describeLast(items, 'sleep', now), /^Se despertó hoy a las 13:55 .*55 min\.$/)
  assert.equal(describeLast(items, 'solids', now), 'Todavía no hay registros de sólidos.')
  assert.equal(describeLast(items, 'sleep', now, at(20, 15)), 'Está durmiendo desde las 15:00, hace 20 min.')
})

test('el resumen semanal promedia solo los días completos', () => {
  // The diary starts at 10:00 on the 19th and today is still open, so neither counts.
  assert.equal(diaryStart(journal, items), new Date(2026, 4, 19, 10).getTime())
  assert.match(describeWeek(journal, items, 'day', now), /Sueño: 9 h 25 min\.\nTomas: 2\.\nSólidos: sin registros\.\nPañales: 2\./)
  const earlier = { ...journal, changes: [...journal.changes, { id: 'd0', status: 'Seco', created_at: at(18, 9) }] }
  assert.match(describeWeek(earlier, activities(earlier), 'diapers', now), /^Pañales: 3 · promedio de 2 por día completo\.$/)
  assert.equal(completeDayAverage([{ date: new Date(2026, 4, 20), sleep: 60 }], now, 0, day => day.sleep), null)
})

test('sin Gemini, Luna no repite la misma respuesta a preguntas distintas', () => {
  const given = new Set()
  const context = turn => ({ name: 'Leo', last: describeLast(items, 'day', now), turn, given })
  const answers = ['¿Capital de Francia?', 'Háblame de dinosaurios', '¿Quién ganó?', 'Cuéntame un cuento',
    '¿Cómo preparo la maleta?', '¿Qué llevo al parque?', 'Otra vez la maleta'].map((question, turn) => localIdea(question, context(turn)))
  assert.equal(new Set(answers).size, answers.length)
  assert.match(answers[0], /«¿Capital de Francia\?».*Leo/)
  assert.match(answers[6], /^Ya te conté/)
})

test('la cinta de 24 horas recorta el sueño por día y no adelanta el futuro', () => {
  const today = dayRibbon(journal, items, now, now)
  const minutes = rows => rows.map(({ from, to }) => [from, to].map(part => Math.round(part * 1440)))
  assert.deepEqual(minutes(today.sleeps), [[0, 330], [780, 835]])
  assert.deepEqual(today.marks.map(mark => mark.kind), ['bottle'])
  assert.equal(Math.round(today.now * 1440), 920)
  const yesterday = dayRibbon(journal, items, new Date(2026, 4, 19), now)
  assert.deepEqual(minutes(yesterday.sleeps), [[1260, 1440]])
  assert.equal(yesterday.marks.length, 3)
  // After midnight the strip falls back to yesterday until something is recorded today.
  const night = new Date(2026, 4, 21, 0, 25)
  assert.equal(ribbonDay(journal, items, night).getDate(), 20)
  assert.equal(ribbonDay(journal, items, now), now)
  assert.equal(ribbonDay(empty, [], night), night)
  assert.equal(yesterday.now, null)
})
