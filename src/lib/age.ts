import { differenceInCalendarDays, differenceInMonths, parseISO } from 'date-fns'

export function babyAge(birth: string, now = new Date()) {
  const date = parseISO(birth)
  const days = differenceInCalendarDays(now, date)
  if (!Number.isFinite(days) || days < 0) return ''
  const months = differenceInMonths(now, date)
  if (!months) return days === 0 ? 'Recién nacido' : days === 1 ? '1 día' : days + ' días'
  if (months < 24) return months === 1 ? '1 mes' : months + ' meses'
  return Math.floor(months / 12) + ' años'
}
