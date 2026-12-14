// "12 min ago", "yesterday, 18:40", "12 Dec, 09:00" (mockups 4, 5, 12), in the interface language.
export function relativeTime(iso: string, now: Date, language: string): string {
  const date = new Date(iso)
  const minutes = Math.round((now.getTime() - date.getTime()) / 60_000)
  const relative = new Intl.RelativeTimeFormat(language, { numeric: 'auto', style: 'short' })
  const time = new Intl.DateTimeFormat(language, { hour: '2-digit', minute: '2-digit' }).format(date)
  if (minutes < 1) return relative.format(0, 'minute')
  if (minutes < 60) return relative.format(-minutes, 'minute')
  if (minutes < 6 * 60) return relative.format(-Math.round(minutes / 60), 'hour')
  const days = dayNumber(now) - dayNumber(date)
  if (days === 0) return time
  if (days === 1) return `${relative.format(-1, 'day')}, ${time}`
  const day = new Intl.DateTimeFormat(language, { day: 'numeric', month: 'short' }).format(date)
  return `${day}, ${time}`
}

// The local calendar day, to tell "today" from "yesterday" whatever the hour.
function dayNumber(date: Date): number {
  return Math.floor((date.getTime() - date.getTimezoneOffset() * 60_000) / 86_400_000)
}
