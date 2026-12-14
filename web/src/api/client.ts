import createClient, { type Middleware } from 'openapi-fetch'
import type { paths } from './schema.d.ts'
import { readServerAddress } from './serverAddress'
import { clearSession, readSession } from './session'

// The only way screens call the server (ADR-0009). In Docker, Caddy forwards /api/* to the server;
// set VITE_API_URL to the server origin when the web client is served elsewhere (e.g. `npm run dev`).
export const defaultBaseUrl: string = import.meta.env.VITE_API_URL ?? '/api'
// The address chosen on the login page wins; changing it reloads the page, so this is read once.
export const baseUrl: string = readServerAddress() ?? defaultBaseUrl

const bearer: Middleware = {
  onRequest({ request }) {
    const session = readSession()
    if (session) request.headers.set('Authorization', `Bearer ${session.token}`)
    return request
  },
  // A 401 on a request that carried a token means the session ended on the server: forget it, so
  // the router sends the user to the login page instead of every screen showing its own error.
  onResponse({ request, response }) {
    if (response.status === 401 && request.headers.has('Authorization')) clearSession()
    return response
  },
}

export const api = createClient<paths>({ baseUrl })
api.use(bearer)
