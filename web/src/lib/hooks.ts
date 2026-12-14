import { useCallback, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { Loaded } from './apiErrors'
import { relativeTime } from './time'

export function useDocumentTitle(title: string) {
  const { t } = useTranslation()

  useEffect(() => {
    document.title = t('app.documentTitle', { title })
  }, [t, title])
}

// Dates follow the interface language, not the browser's.
export function useDateFormat() {
  const { i18n } = useTranslation()
  const format = new Intl.DateTimeFormat(i18n.language, { dateStyle: 'medium', timeStyle: 'short' })
  return (iso: string) => format.format(new Date(iso))
}

// "12 min ago", measured from when the page opened: times do not move while the user reads.
export function useRelativeTime() {
  const { i18n } = useTranslation()
  const [now] = useState(() => new Date())
  return (iso: string) => relativeTime(iso, now, i18n.language)
}

type Stored<T> = { request: string; state: Loaded<T> }

// Loads on mount and whenever `key` changes; `reload` retries. `setValue` edits the loaded value in
// place, for optimistic updates. A result is kept with the request it answers, so the state shows
// "loading" for a new key or attempt without resetting it from an effect.
export function useLoaded<T>(fetcher: () => Promise<Loaded<T>>, key: string | number | null = null) {
  const [attempt, setAttempt] = useState(0)
  const request = `${key}#${attempt}`
  const [stored, setStored] = useState<Stored<T> | null>(null)

  useEffect(() => {
    let active = true
    void fetcher().then((state) => {
      if (active) setStored({ request, state })
    })
    return () => {
      active = false
    }
    // The fetcher is a new function on every render: the request string says when to load again.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [request])

  const reload = useCallback(() => setAttempt((count) => count + 1), [])
  const setValue = useCallback(
    (update: (value: T) => T) =>
      setStored((current) =>
        current && current.state.kind === 'ready' ? { ...current, state: { kind: 'ready', value: update(current.state.value) } } : current,
      ),
    [],
  )
  const state: Loaded<T> = stored && stored.request === request ? stored.state : { kind: 'loading' }
  return { state, reload, setValue }
}
