import type { Kind } from './journal'

export type Announcement = { kind: Kind; title: string; detail: string }
export const announceEvent = 'lunacare:announce'

export function announce(detail: Announcement) {
  window.dispatchEvent(new CustomEvent(announceEvent, { detail }))
}
