import { useCallback, useEffect, useMemo, useState } from 'react'
import { useBabies } from './useBabies'
import { dbHelpers } from '../lib/db'
import { activities, empty, type Journal } from '../lib/journal'

type Result = { id: string; journal: Journal; error: boolean; version: number }

export function useJournal() {
  const { selectedBaby } = useBabies()
  const id = selectedBaby?.id
  const [result, setResult] = useState<Result>()
  const [version, setVersion] = useState(0)
  const [now, setNow] = useState(() => new Date())
  const retry = useCallback(() => setVersion(v => v + 1), [])

  useEffect(() => {
    const tick = () => setNow(new Date())
    const timer = window.setInterval(tick, 30000)
    window.addEventListener('luna-action-completed', retry)
    window.addEventListener('focus', tick)
    window.addEventListener('storage', retry)
    return () => {
      clearInterval(timer)
      window.removeEventListener('focus', tick)
      window.removeEventListener('storage', retry)
      window.removeEventListener('luna-action-completed', retry)
    }
  }, [retry])

  useEffect(() => {
    if (!id) return
    let active = true
    Promise.all([dbHelpers.getSleepLogs(id), dbHelpers.getDiets(id),
      dbHelpers.getDiapers(id), dbHelpers.getSolids(id)]).then(([sleep, milk, diapers, solids]) => {
      if (!active) return
      if (sleep.error || milk.error || diapers.error || solids.error) throw Error()
      setResult({ id, version, error: false, journal: {
        sleeps: sleep.data ?? [], feeds: milk.data ?? [], changes: diapers.data ?? [], meals: solids.data ?? [],
      } })
      setNow(new Date())
    }).catch(() => {
      if (active) setResult({ id, version, error: true, journal: empty })
    })
    return () => { active = false }
  }, [id, version])

  const loading = !result || result.id !== id || result.version !== version
  const journal = loading ? empty : result.journal
  const items = useMemo(() => activities(journal), [journal])
  return { journal, items, now, loading, error: !loading && result.error, retry }
}
