import test from 'node:test';
import assert from 'node:assert/strict';
import { handleChat } from '../api/chat.ts';
import { readIntent } from '../src/lib/lunaIntent.ts';
import { sleepInterval } from '../src/lib/sleepInterval.ts';

test('la bitácora separa resúmenes de propuestas y rechaza acciones ambiguas', () => {
    assert.deepEqual(readIntent('Resumen de hoy'), { summary: 'day', yesterday: false });
    assert.deepEqual(readIntent('¿Cuánto durmió ayer?'), { summary: 'sleep', yesterday: true });
    assert.deepEqual(readIntent('Tomas y sólidos de hoy'), { summary: 'feeding', yesterday: false });
    for (const message of ['No durmió 20 min', 'Durmió 25 h', 'Borra este perfil', '¿Pañal mojado?', 'Fórmula 0 ml']) {
        assert.ok(!readIntent(message).proposal);
    }
});

test('las propuestas no se escriben hasta confirmarlas y usan el perfil y las unidades correctos', async () => {
    const calls = [];
    const db = {
        insertDiet: row => calls.push(row), insertSleepLog: row => calls.push(row),
        insertDiaper: row => calls.push(row), insertSolids: row => calls.push(row),
    };
    const now = new Date('2026-01-06T03:45:00Z');
    const ids = { user_id: 'u', baby_id: 'b' };
    const proposals = ['Pecho 10 min', 'Tomó 95 ml de fórmula', 'Durmió 1 h y 15 min', 'Pañal mojado', 'Comió pera y avena']
        .map(message => readIntent(message, now).proposal);
    assert.equal(calls.length, 0);
    for (const proposal of proposals) await proposal.write(db, ids);
    assert.deepEqual(calls[0], { ...ids, type: 'breast', amount: 10, observations: '' });
    assert.deepEqual(calls[1], { ...ids, type: 'bottle_formula', amount: 95, observations: '' });
    assert.equal(calls[2].start_time, '2026-01-06T02:30:00.000Z');
    assert.equal(calls[3].status, 'Mojado');
    assert.deepEqual(calls[4].foods, ['pera', 'avena']);
});

test('el sueño manual puede empezar el día anterior y siempre se interpreta en la zona local', () => {
    const now = new Date(2026, 0, 2, 9);
    const { start, end } = sleepInterval('2026-01-02', '22:35', '06:00', now);
    assert.equal(start.toISOString(), new Date(2026, 0, 1, 22, 35).toISOString());
    assert.equal(end.toISOString(), new Date(2026, 0, 2, 6).toISOString());
    assert.throws(() => sleepInterval('2026-01-02', '06:00', '06:00', now));
    assert.throws(() => sleepInterval('2026-01-02', '06:00', '12:00', now));
    assert.throws(() => sleepInterval('', '06:00', '07:00', now));
});

const env = { LUNACARE_GEMINI_KEY: 'mock-gemini', VITE_SUPABASE_URL: 'https://supabase.invalid', VITE_SUPABASE_ANON_KEY: 'mock-anon' };
const auth = { authorization: 'Bearer mock-token', 'content-type': 'application/json' };
async function request(headers, body, settings = env) {
    const response = {
        writeHead(status, headers) { this.status = status; this.headers = headers; },
        end(t) { this.data = JSON.parse(t); },
    };
    await handleChat({ headers, body, method: 'POST' }, response, settings);
    return response;
}

test('el servidor rechaza consultas sin sesión, formatos no admitidos y variables ausentes', async t => {
    const fetch = t.mock.method(globalThis, 'fetch', () => { throw new Error('No se esperaba tráfico'); });
    assert.equal((await request({}, { message: 'Hola' })).status, 401);
    assert.equal((await request(auth, { message: 'Hola', image: { mimeType: 'text/html', data: 'aaaa' } })).status, 400);
    assert.equal((await request(auth, { message: 'Hola' }, {})).status, 503);
    const legacy = { ...env, LUNACARE_GEMINI_KEY: '', GEMINI_API_KEY: 'legacy', VITE_GEMINI_API_KEY: 'public' };
    assert.equal((await request(auth, { message: 'Hola' }, legacy)).status, 503);
    assert.equal(fetch.mock.callCount(), 0);
});

test('el servidor valida el token antes de usar Gemini y limita la solicitud a la pregunta', async t => {
    const urls = [];
    let authorized = false;
    t.mock.method(globalThis, 'fetch', async (url, options) => {
        urls.push(String(url));
        if (String(url).includes('supabase.invalid')) {
            assert.equal(options.headers.authorization, auth.authorization);
            assert.equal(options.headers.apikey, 'mock-anon');
            return authorized ? Response.json({ id: 'u' }) : Response.json({}, { status: 401 });
        }
        assert.equal(options.headers['x-goog-api-key'], 'mock-gemini');
        assert.equal(options.headers.authorization, undefined);
        assert.ok(!String(url).includes('mock-gemini'));
        assert.ok(!options.body.includes('historial-privado'));
        return Response.json({ candidates: [{ content: { parts: [{ text: 'Respuesta' }] } }] });
    });
    const data = { message: 'Pregunta', babyContext: 'historial-privado', chatHistory: ['historial-privado'] };
    assert.equal((await request(auth, data)).status, 401);
    assert.equal(urls.length, 1);
    authorized = true;
    const response = await request(auth, data);
    assert.equal(urls.length, 3);
    assert.equal(response.status, 200);
    assert.equal(response.headers['Cache-Control'], 'no-store');
    assert.deepEqual(response.data, { text: 'Respuesta' });
});

test('los fallos de red y cuotas se informan sin reenviar errores del proveedor', async t => {
    const fetch = t.mock.method(globalThis, 'fetch', async () => { throw new Error('información interna'); });
    const message = { message: 'Hola' };
    assert.equal((await request(auth, message)).status, 502);
    for (const status of [402, 429]) {
        fetch.mock.mockImplementation(async url => String(url).includes('supabase.invalid')
            ? Response.json({ id: 'u' }) : Response.json({ error: 'información interna' }, { status }));
        const response = await request(auth, message);
        assert.equal(response.status, 429);
        assert.ok(!response.data.error.includes('información interna'));
    }
});

test('Luna reconoce saludos, conversación y ayuda sin repetir la guía de registros', () => {
    for (const greeting of ['hey', '¡Hola, Luna!', 'Buenos días', 'holaaa', 'Hola, ¿cómo estás?']) {
        assert.match(readIntent(greeting).answer, /¡Hola!/)
        assert.doesNotMatch(readIntent(greeting).answer, /Fórmula/)
    }
    assert.match(readIntent('Gracias, Luna').answer, /gusto/)
    assert.match(readIntent('¿Quién eres?').answer, /asistente/)
    assert.match(readIntent('Ayuda').answer, /Fórmula/)
    assert.match(readIntent('Resumen de la semana').answer, /Reportes/)
})

test('las preguntas abiertas requieren revisión y quedan separadas de la bitácora', () => {
    for (const prompt of ['Dame 3 ideas para organizar los pañales', '¿Qué llevo al parque hoy?', '¿Cómo puedo preparar la salida?', 'Busco ideas para un paseo']) {
        assert.deepEqual(readIntent(prompt), { general: true })
    }
    assert.deepEqual(readIntent('¿Cuántos pañales cambió ayer?'), { summary:'diapers', yesterday:true })
    assert.ok(readIntent('Durmió 1 hora').proposal)
    assert.ok(!readIntent('No durmió 1 hora').proposal)
})
