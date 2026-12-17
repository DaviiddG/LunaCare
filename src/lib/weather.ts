export type City = {
    name: string;
    region: string;
    country: string;
    latitude: number;
    longitude: number;
};

export type HourForecast = {
    time: string; // HH:mm in the selected city's time zone
    temperature: number;
    rainProbability: number | null;
    code: number;
    isDay: boolean;
};

export type Weather = {
    current: HourForecast;
    hours: HourForecast[];
    sunset: string | null;
    timezone: string;
};

// Open-Meteo updates its current conditions in 15-minute steps. Expire at
// the next boundary so neither the current hour nor today's sunset rolls over.
const cities = new Map<string, City[]>();
const forecasts = new Map<string, Weather>();
let quarterHour = 0;

async function request<T>(
    url: URL, cache: Map<string, T>, parse: (data: unknown) => T, signal?: AbortSignal,
): Promise<T> {
    signal?.throwIfAborted();
    const period = Math.floor(Date.now() / 900_000);
    if (quarterHour !== period) {
        cities.clear();
        forecasts.clear();
        quarterHour = period;
    }
    const cached = cache.get(url.href);
    if (cached) return cached;

    const controller = new AbortController();
    const cancel = () => controller.abort();
    signal?.addEventListener('abort', cancel, { once: true });
    const timeout = setTimeout(cancel, 10_000);
    try {
        const response = await fetch(url, {
            signal: controller.signal, credentials: 'omit', referrerPolicy: 'no-referrer',
        });
        if (response.status === 429) throw new Error('Hay demasiadas consultas. Inténtalo en unos minutos.');
        if (!response.ok) throw new Error('El servicio del clima no está disponible. Inténtalo más tarde.');
        const result = parse(await response.json());
        controller.signal.throwIfAborted();
        if (quarterHour === period) {
            if (cache.size >= 20) cache.clear();
            cache.set(url.href, result);
        }
        return result;
    } catch (error) {
        signal?.throwIfAborted();
        if (controller.signal.aborted) throw new Error('La consulta tardó demasiado. Vuelve a intentarlo.');
        if (error instanceof TypeError) throw new Error('No se pudo conectar con Open-Meteo. Revisa tu conexión.');
        if (error instanceof SyntaxError || error instanceof RangeError) throw invalidData();
        throw error;
    } finally {
        clearTimeout(timeout);
        signal?.removeEventListener('abort', cancel);
    }
}

const invalidData = () => new Error('No se recibieron datos válidos de Open-Meteo. Vuelve a intentarlo.');
const isRecord = (value: unknown): value is Record<string, unknown> =>
    typeof value === 'object' && value !== null && !Array.isArray(value);
const finite = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value);
const validLatitude = (value: unknown): value is number => finite(value) && Math.abs(value) <= 90;
const validLongitude = (value: unknown): value is number => finite(value) && Math.abs(value) <= 180;

function parseCities(data: unknown): City[] {
    if (!isRecord(data) || data.error) throw invalidData();
    if (data.results === undefined) return []; // Empty results omit the field.
    if (!Array.isArray(data.results)) throw invalidData();
    return data.results.flatMap((item: unknown) => {
        if (!isRecord(item)) return [];
        const { name, admin1, country, latitude, longitude, feature_code } = item;
        if (typeof name !== 'string' || !name.trim() || !validLatitude(latitude) || !validLongitude(longitude)) return [];
        // GeoNames also returns mountains, rivers and other natural features.
        if (typeof feature_code === 'string' && !/^(PPL|ADM)/.test(feature_code)) return [];
        return [{
            name, latitude, longitude,
            region: typeof admin1 === 'string' ? admin1 : '',
            country: typeof country === 'string' ? country : '',
        }];
    });
}

export async function searchCities(query: string, signal?: AbortSignal): Promise<City[]> {
    const name = query.trim().normalize();
    if (name.length < 2) return [];
    const url = new URL('https://geocoding-api.open-meteo.com/v1/search');
    url.search = new URLSearchParams({ name, count: '6', language: 'es' }).toString();
    return request(url, cities, parseCities, signal);
}

function parseWeather(data: unknown): Weather {
    if (!isRecord(data)) throw invalidData();
    const { current, hourly, daily, timezone } = data;
    if (typeof timezone !== 'string' || !isRecord(current) || !isRecord(hourly)) throw invalidData();
    const { time, temperature_2m, weather_code, is_day, precipitation_probability } = hourly;
    const now = current.time;
    if (!finite(now) || !Array.isArray(time) || !Array.isArray(temperature_2m) ||
        !Array.isArray(weather_code) || !Array.isArray(is_day)) throw invalidData();

    // Convert Unix timestamps with the city's IANA zone, not the device zone
    // or a fixed offset. This keeps hours ordered across midnight and DST.
    const clock = new Intl.DateTimeFormat('es-ES', {
        timeZone: timezone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
    });
    const formatTime = (seconds: number) => clock.format(seconds * 1000);
    function reading(at: unknown, temperature: unknown, code: unknown, day: unknown, rain: unknown): HourForecast {
        if (!finite(at) || !finite(temperature) || !finite(code) || (day !== 0 && day !== 1)) throw invalidData();
        return {
            time: formatTime(at), temperature, code, isDay: day === 1,
            rainProbability: finite(rain) && rain >= 0 && rain <= 100 ? rain : null,
        };
    }

    const next = time.findIndex(at => finite(at) && at > now);
    if (next < 0 || time.length < next + 6) throw invalidData();
    const rain = Array.isArray(precipitation_probability) ? precipitation_probability : [];
    const hours = time.slice(next, next + 6).map((at, i) =>
        reading(at, temperature_2m[next + i], weather_code[next + i], is_day[next + i], rain[next + i]));
    const sunset = isRecord(daily) && Array.isArray(daily.sunset) ? daily.sunset[0] : null;
    const midnight = isRecord(daily) && Array.isArray(daily.time) ? daily.time[0] : null;
    return {
        // Open-Meteo assigns precipitation probability to the hour ending at
        // the given timestamp. The next whole hour covers the current moment.
        current: reading(now, current.temperature_2m, current.weather_code, current.is_day, rain[next]),
        hours, timezone,
        // In polar regions a day without sunset can return midnight.
        sunset: finite(sunset) && sunset !== midnight ? formatTime(sunset) : null,
    };
}

export async function getWeather(city: City, signal?: AbortSignal): Promise<Weather> {
    if (!validLatitude(city.latitude) || !validLongitude(city.longitude)) throw new Error('Vuelve a elegir una ciudad.');
    const url = new URL('https://api.open-meteo.com/v1/forecast');
    const variables = 'temperature_2m,weather_code,is_day';
    url.search = new URLSearchParams({
        latitude: String(city.latitude), longitude: String(city.longitude),
        timezone: 'auto', timeformat: 'unixtime', forecast_days: '2',
        current: variables, hourly: variables + ',precipitation_probability', daily: 'sunset',
    }).toString();
    return request(url, forecasts, parseWeather, signal);
}

const conditions: Record<number, string> = {
    1: 'Casi despejado', 2: 'Parcialmente nublado', 3: 'Nublado', 45: 'Niebla', 48: 'Niebla con escarcha',
    51: 'Llovizna ligera', 53: 'Llovizna', 55: 'Llovizna intensa', 56: 'Llovizna helada', 57: 'Llovizna helada',
    61: 'Lluvia ligera', 63: 'Lluvia moderada', 65: 'Lluvia intensa', 66: 'Lluvia helada', 67: 'Lluvia helada',
    71: 'Nieve ligera', 73: 'Nieve', 75: 'Nieve intensa', 77: 'Nieve granulada',
    80: 'Chubascos ligeros', 81: 'Chubascos', 82: 'Chubascos intensos', 85: 'Chubascos de nieve', 86: 'Chubascos de nieve',
    95: 'Tormenta', 96: 'Tormenta con granizo', 97: 'Tormenta intensa', 99: 'Tormenta con granizo',
};

export function weatherLabel(code: number, isDay = true): string {
    if (code === 0) return isDay ? 'Soleado' : 'Despejado';
    return conditions[code] ?? 'Sin descripción';
}
