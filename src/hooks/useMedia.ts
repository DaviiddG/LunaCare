import { useCallback, useSyncExternalStore } from 'react'

export function useMedia(query: string) {
  const subscribe = useCallback((update: () => void) => {
    const media = window.matchMedia(query)
    media.addEventListener('change', update)
    return () => media.removeEventListener('change', update)
  }, [query])
  return useSyncExternalStore(subscribe, () => window.matchMedia(query).matches)
}
