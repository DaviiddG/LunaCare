import { useEffect, useState } from 'react'
import { announceEvent, type Announcement } from '../lib/announce'
import { Mark } from './JournalUI'
import '../pages/journal.css'

// Lives above the routes, so the confirmation survives the trip back to the start screen.
export function Toast() {
  const [message, setMessage] = useState<Announcement & { key: number }>()
  useEffect(() => {
    let timer: number
    const show = (event: Event) => {
      clearTimeout(timer)
      setMessage({ ...(event as CustomEvent<Announcement>).detail, key: Date.now() })
      timer = window.setTimeout(() => setMessage(undefined), 4500)
    }
    window.addEventListener(announceEvent, show)
    return () => { clearTimeout(timer); window.removeEventListener(announceEvent, show) }
  }, [])
  return <div role="status">
    {message && <div className="lc-toast" key={message.key}>
      <Mark kind={message.kind} />
      <p><b>{message.title}</b><small>{message.detail}</small></p>
    </div>}
  </div>
}
