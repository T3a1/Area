// Keys under `errors` in the locale files: the screens never show the server's own text.
export type ApiErrorKey = 'signedOut' | 'notFound' | 'refused' | 'notConfigured' | 'network' | 'server'

// `status` is null when the request never got an answer (offline, server down, CORS).
export function apiErrorKey(status: number | null): ApiErrorKey {
  if (status === null) return 'network'
  if (status === 401) return 'signedOut'
  if (status === 404) return 'notFound'
  if (status === 400) return 'refused'
  if (status === 503) return 'notConfigured'
  return 'server'
}

export type Loaded<T> = { kind: 'loading' } | { kind: 'error'; error: ApiErrorKey } | { kind: 'ready'; value: T }

// Runs an openapi-fetch call and turns its outcome into a Loaded value: no screen handles a throw.
export async function load<T>(call: () => Promise<{ data?: T; response: Response }>): Promise<Loaded<T>> {
  try {
    const { data, response } = await call()
    return data !== undefined ? { kind: 'ready', value: data } : { kind: 'error', error: apiErrorKey(response.status) }
  } catch {
    return { kind: 'error', error: 'network' }
  }
}
