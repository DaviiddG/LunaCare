// node --experimental-strip-types --test tests/weather.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { getWeather, searchCities, weatherLabel } from '../src/lib/weather.ts';

const city = { name: 'Bogotá', region: 'Bogotá D.C.', country: 'Colombia', latitude: 4.61, longitude: -74.08 };

function forecast(timezone = 'America/Bogota', start = Date.UTC(2026, 0, 2, 4) / 1000) {
    return {
        timezone,
        current: { time: start + 2700, temperature_2m: 16.5, weather_code: 2, is_day: 0 },
        hourly: {
            time: Array.from({ length: 8 }, (_, n) => start + n * 3600),
            temperature_2m: [17, 16, 15, 14, 13, 14, 16, 17],
            weather_code: [2, 3, 61, 51, 1, 0, 0, 2],
            is_day: [0, 0, 0, 0, 0, 0, 0, 1],
            precipitation_probability: [4, 10, 80, 40, null, 0, 5, 6],
        },
        daily: { time: [start - 23 * 3600], sunset: [start - 5 * 3600 - 600] },
    };
}

test('busca ciudades en español, filtra coordenadas inválidas y conserva las tildes', async t => {
    t.mock.method(Date, 'now', () => 120_000);
    const fetch = t.mock.method(globalThis, 'fetch', async () => Response.json({ results: [
        { ...city, admin1: city.region, feature_code: 'PPLC' },
        { ...city, latitude: 140 }, { ...city, feature_code: 'MT' }, null,
    ] }));
    assert.deepEqual(await searchCities(' B '), []);
    assert.deepEqual(await searchCities(' Bogotá '), [city]);
    assert.deepEqual(await searchCities('Bogotá'), [city]);
    assert.equal(fetch.mock.callCount(), 1);
    const [url, init] = fetch.mock.calls[0].arguments;
    assert.equal(url.origin, 'https://geocoding-api.open-meteo.com');
    assert.equal(url.searchParams.get('language'), 'es');
    assert.equal(url.searchParams.get('name'), 'Bogotá');
    assert.equal(init.credentials, 'omit');
    assert.equal(init.referrerPolicy, 'no-referrer');
});

test('una búsqueda sin coincidencias no se trata como fallo de red', async t => {
    t.mock.method(globalThis, 'fetch', async () => Response.json({ generationtime_ms: 1 }));
    assert.deepEqual(await searchCities('xyzabc'), []);
});

test('usa la hora de la ciudad al cruzar medianoche, sin datos personales en la URL', async t => {
    const fetch = t.mock.method(globalThis, 'fetch', async () => Response.json(forecast()));
    const result = await getWeather({ ...city, name: 'dato sensible', user_id: 'secreto' });
    const [url] = fetch.mock.calls[0].arguments;
    assert.equal(url.origin, 'https://api.open-meteo.com');
    assert.equal(url.searchParams.get('timezone'), 'auto');
    assert.doesNotMatch(url.href, /dato|secreto/);
    assert.equal(result.current.time, '23:45');
    assert.equal(result.current.isDay, false);
    assert.equal(result.current.rainProbability, 10);
    assert.equal(result.sunset, '17:50');
    assert.deepEqual(result.hours.map(h => h.time), ['00:00', '01:00', '02:00', '03:00', '04:00', '05:00']);
    assert.deepEqual(result.hours.map(h => h.rainProbability), [10, 80, 40, null, 0, 5]);
});

test('respeta el salto de horario de verano y tolera una puesta del sol ausente', async t => {
    const data = forecast('America/New_York', Date.UTC(2026, 2, 8, 5) / 1000);
    data.daily.sunset = data.daily.time;
    t.mock.method(globalThis, 'fetch', async () => Response.json(data));
    const result = await getWeather({ ...city, latitude: 40.71 });
    assert.deepEqual(result.hours.map(h => h.time), ['01:00', '03:00', '04:00', '05:00', '06:00', '07:00']);
    assert.equal(result.sunset, null);
});

test('la caché por coordenadas vence cada cuarto de hora y respeta la cancelación', async t => {
    let now = 899999;
    t.mock.method(Date, 'now', () => now);
    const fetch = t.mock.method(globalThis, 'fetch', async () => Response.json(forecast()));
    await getWeather(city);
    await getWeather(city);
    await assert.rejects(getWeather(city, AbortSignal.abort()), { name: 'AbortError' });
    assert.equal(fetch.mock.callCount(), 1);
    now++;
    await getWeather(city);
    assert.equal(fetch.mock.callCount(), 2);
});

test('rechaza coordenadas inválidas y no guarda respuestas incompletas ni errores de cuota', async t => {
    const place = { ...city, longitude: -76.53 };
    const fetch = t.mock.method(globalThis, 'fetch', async () => Response.json({}));
    await assert.rejects(getWeather({ ...city, longitude: NaN }), /ciudad/);
    assert.equal(fetch.mock.callCount(), 0);
    await assert.rejects(getWeather(place), /datos válidos/);
    fetch.mock.mockImplementation(async () => new Response(null, { status: 429 }));
    await assert.rejects(getWeather(place), /demasiadas consultas/);
});

test('distingue cancelación del usuario de tiempo de espera agotado', async t => {
    t.mock.timers.enable({ apis: ['setTimeout'] });
    t.mock.method(globalThis, 'fetch', (_, { signal }) => new Promise((_, reject) => {
        signal.addEventListener('abort', () => reject(signal.reason), { once: true });
    }));
    const controller = new AbortController();
    const pending = searchCities('Cali', controller.signal);
    controller.abort();
    await assert.rejects(pending, { name: 'AbortError' });
    const retry = searchCities('Cali');
    t.mock.timers.tick(10_000);
    await assert.rejects(retry, /tardó demasiado/);
});

test('usa etiquetas de cielo despejado, lluvia, tormenta y códigos desconocidos', () => {
    assert.equal(weatherLabel(0, false), 'Despejado');
    assert.equal(weatherLabel(0, true), 'Soleado');
    assert.equal(weatherLabel(61), 'Lluvia ligera');
    assert.equal(weatherLabel(97), 'Tormenta intensa');
    assert.equal(weatherLabel(100), 'Sin descripción');
});
