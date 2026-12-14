import createClient, { type Middleware } from 'openapi-fetch'
import type { PendingPaths } from './pending'
import type { paths } from './schema.d.ts'
import { readSession } from './session'

// The only way screens call the server (ADR-0009). In Docker, Caddy forwards /api/* to the server;
// set VITE_API_URL to the server origin when the web client is served elsewhere (e.g. `npm run dev`).
export const baseUrl: string = import.meta.env.VITE_API_URL ?? '/api'

const bearer: Middleware = {
  onRequest({ request }) {
    const session = readSession()
    if (session) request.headers.set('Authorization', `Bearer ${session.token}`)
    return request
  },
}

export const api = createClient<paths & PendingPaths>({ baseUrl })
api.use(bearer)
