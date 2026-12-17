import { useEffect, useState } from 'react'
import { ChevronDown, Cloud, CloudFog, CloudLightning, CloudMoon, CloudRain, CloudSnow, CloudSun, Droplets, MapPin, Moon, Search, Sun, Sunset } from 'lucide-react'
import { isDemo, isLocal, preferences } from '../lib/demo'
import { getWeather, searchCities, weatherLabel, type HourForecast, type Weather, type City } from '../lib/weather'
import { Dialog } from './JournalUI'
import { useAuth } from '../hooks/useAuth'
import './weather.css'


const example: City = { name: 'Bogotá', region: 'Bogotá D.C.', country: 'Colombia', latitude: 4.60971, longitude: -74.08175 }

function savedCity(cityKey: string) {
  try {
    const value = preferences.getItem(cityKey)
    if (value === null && isDemo && !isLocal) return example
    const city: City | null = JSON.parse(value || 'null')
    if (city && typeof city.name === 'string' && Number.isFinite(city.latitude) && Number.isFinite(city.longitude)) return city
  } catch { /* A damaged preference shouldn't block the journal. */ }
  return null
}

function Sky({ hour, size = 24 }: { hour: HourForecast; size?: number }) {
  const { code, isDay } = hour
  const Icon = code <= 1 ? (isDay ? Sun : Moon) : code === 2 ? (isDay ? CloudSun : CloudMoon)
    : code === 3 ? Cloud : code <= 48 ? CloudFog : code >= 95 ? CloudLightning
    : (code >= 71 && code <= 77) || code >= 85 ? CloudSnow : CloudRain
  return <Icon aria-hidden size={size} className={isDay && code <= 2 ? 'lc-sun' : 'lc-cloud'} strokeWidth={1.7} />
}

function Sources() {
  return <div className="lc-credit">
    <a href="https://open-meteo.com/" target="_blank" rel="noreferrer">Open-Meteo</a>
    <a href="https://www.geonames.org/" target="_blank" rel="noreferrer">GeoNames</a>
    <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">CC BY 4.0</a>
  </div>
}

function CityPicker({ hasCity, choose, close }: { hasCity: boolean; choose: (city: City | null) => void; close: () => void }) {
  const [term, setTerm] = useState('')
  const [query, setQuery] = useState<{ text: string }>()
  const [results, setResults] = useState<City[]>([])
  const [message, setMessage] = useState('')
  useEffect(() => {
    if (!query) return
    const controller = new AbortController()
    searchCities(query.text, controller.signal).then(cities => {
      if (controller.signal.aborted) return
      setMessage(cities.length ? '' : 'No encontramos esa ciudad. Revisa el nombre.')
      setResults(cities)
    }).catch(error => { if (!controller.signal.aborted) setMessage(error.message) })
    return () => controller.abort()
  }, [query])
  return <Dialog title="Ciudad del pronóstico" close={close}>
    <p className="lc-search-info">Se consulta en Open-Meteo la ciudad que escribas. Tu elección se guarda en este navegador.</p>
    <form className="lc-search" onSubmit={event => {
      event.preventDefault()
      setResults([])
      if (term.trim().length < 2) return setMessage('Escribe al menos dos letras.')
      setMessage('Buscando…')
      setQuery({ text: term.trim() })
    }}>
      <input autoComplete="off" maxLength={90} placeholder="Nombre de la ciudad" aria-label="Nombre de la ciudad" value={term}
        onChange={e => { setTerm(e.target.value); setQuery(undefined); setMessage(''); setResults([]) }} />
      <button className="lc-button" aria-label="Buscar ciudad"><Search size={20} /></button>
    </form>
    <div className="lc-options" aria-live="polite">
      {message && <p className="lc-search-info">{message}</p>}
      {results.map(city => <button key={city.latitude + ',' + city.longitude + city.name} onClick={() => choose(city)}>
        <MapPin size={17} /><span>{city.name}<small>{[city.region, city.country].filter(Boolean).join(', ')}</small></span>
      </button>)}
    </div>
    {hasCity && <button className="lc-text" onClick={() => choose(null)}>Quitar ciudad</button>}
    <Sources />
  </Dialog>
}

function Forecast({ city }: { city: City }) {
  const [data, setData] = useState<Weather>()
  const [error, setError] = useState('')
  const [refresh, setRefresh] = useState(0)
  useEffect(() => {
    let controller: AbortController | undefined
    function update() {
      if (document.hidden) return
      controller?.abort()
      controller = new AbortController()
      const { signal } = controller
      getWeather(city, signal).then(weather => {
        if (!signal.aborted) { setData(weather); setError('') }
      }).catch(e => { if (!signal.aborted) setError(e.message) })
    }
    update()
    const timer = setInterval(update, 900000)
    document.addEventListener('visibilitychange', update)
    return () => {
      controller?.abort()
      clearInterval(timer)
      document.removeEventListener('visibilitychange', update)
    }
  }, [city, refresh])
  if (error) return <div className="lc-quiet"><p role="alert">{error}</p>
    <button className="lc-text" onClick={() => { setError(''); setData(undefined); setRefresh(r => r + 1) }}>Reintentar</button></div>
  if (!data) return <p className="lc-quiet" role="status">Consultando el pronóstico…</p>
  const { current, hours, sunset } = data
  return <>
    <div className="lc-current">
      <div className="lc-sky"><Sky size={42} hour={current} /></div>
      <div><strong>{Math.round(current.temperature)}°C</strong>
        <div>{weatherLabel(current.code, current.isDay)}</div>
      </div>
      <div className="lc-climate">
        {current.rainProbability !== null && <span><Droplets />Lluvia {current.rainProbability}%</span>}
        {sunset && <span><Sunset />Ocaso {sunset}</span>}
      </div>
    </div>
    <ul className="lc-hours" aria-label="Próximas seis horas en la ciudad">
      {hours.map((hour, index) => <li key={hour.time + '-' + index}>
        <time>{hour.time}</time>
        <span title={weatherLabel(hour.code, hour.isDay)}><Sky hour={hour} /><span className="sr-only">{weatherLabel(hour.code, hour.isDay)}</span></span>
        <strong>{Math.round(hour.temperature)}°</strong>
        <span aria-label="Probabilidad de precipitación">{hour.rainProbability === null ? '—' : hour.rainProbability + '%'}</span>
      </li>)}
    </ul>
    <div className="lc-weather-info"><span>Hora local · {current.time}</span><Sources /></div>
  </>
}

export function WeatherCard() {
  const { user } = useAuth()
  const cityKey = 'lunacare:weather:city:' + user?.id
  const [city, setCity] = useState(() => savedCity(cityKey))
  const [open, setOpen] = useState(false)
  function choose(next: City | null) {
    setCity(next)
    setOpen(false)
    try { preferences.setItem(cityKey, JSON.stringify(next)) } catch { /* Session only. */ }
  }
  return <section className="lc-card lc-weather">
    <div className="lc-row">
      <h2 className="lc-title">Clima para el paseo</h2>
      {city && <button aria-label={'Cambiar ciudad, ' + city.name} className="lc-text" onClick={() => setOpen(true)}>
        <MapPin size={15} /><span>{city.name}</span><ChevronDown size={15} /></button>}
    </div>
    {city ? <Forecast key={city.latitude + ',' + city.longitude} city={city} /> :
      <div className="lc-no-city">
        <CloudSun size={46} className="lc-sun" />
        <p>Consulta la temperatura y la probabilidad de lluvia durante las próximas seis horas.</p>
        <button className="lc-button" onClick={() => setOpen(true)}><MapPin size={17} />Elegir ciudad</button>
      </div>}
    {open && <CityPicker hasCity={!!city} choose={choose} close={() => setOpen(false)} />}
  </section>
}
