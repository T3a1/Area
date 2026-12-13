import type { components } from './schema.d.ts'

// Routes agreed on in an issue but not in openapi.json yet, written as openapi-typescript would write them.
// Delete each one once its server issue is merged and `npm run gen:api` has added it to schema.d.ts.

// #192: GET /workflows/{id}/runs
export type RunStepDto = {
  id: string
  status: components['schemas']['RunStatus']
  error: string | null
}

export type RunDto = {
  id: string
  status: components['schemas']['RunStatus']
  branch: 'then' | 'else' | null
  startedAt: string
  finishedAt: string | null
  error: string | null
  steps: RunStepDto[]
}

export type PendingPaths = {
  '/workflows/{id}/runs': {
    parameters: { query?: never; header?: never; path?: never; cookie?: never }
    get: {
      parameters: {
        query?: { limit?: number; before?: string }
        header?: never
        path: { id: string }
        cookie?: never
      }
      requestBody?: never
      responses: {
        200: { headers: { [name: string]: unknown }; content: { 'application/json': RunDto[] } }
        401: { headers: { [name: string]: unknown }; content?: never }
        404: { headers: { [name: string]: unknown }; content?: never }
      }
    }
    put?: never
    post?: never
    delete?: never
    options?: never
    head?: never
    patch?: never
    trace?: never
  }
}
