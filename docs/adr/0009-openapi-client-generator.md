# 0009. OpenAPI client generator for web and mobile

- **Status**: Accepted
- **Date**: 2026-12-07
- **Why this deserves a record**: both clients call the server only through this generated code, and it is how a contract change breaks the client build instead of failing at runtime.

## Context
ADR-0004 (mobile) and ADR-0005 (web) both say "API client generated from the OpenAPI description, generator chosen at MVP". The server publishes its OpenAPI 3.0 description with `@nestjs/swagger` (ADR-0002). This choice blocks M14 (contract test), M17a (web auth screens) and M22a (mobile client).

Constraints for this project:
- One tool for both clients: React + Vite in the browser, React Native with Expo on Android (Hermes, no Node APIs, incomplete `URL` support).
- The base URL is set at runtime: the mobile user types the server address.
- Every call sends a bearer token.
- The generator runs in CI and in the Docker builds, which have Node but no Java.
- If the contract changes (a field renamed or removed), the client must fail at `tsc`, not in front of the user.
- The web and mobile codebases stay separate (ADR-0004): no shared package.

Evidence: the three options from #55 were run on 2026-12-07 against an OpenAPI document with the same shape `@nestjs/swagger` produces for the NestJS spike (`POST /workflows`, `GET /workflows/{id}`, a typed 400 body, bearer auth). For each one we wrote a small typed caller and compiled it with `tsc --strict`. Then we renamed `reactions` to `steps` in the description, regenerated, and compiled again.

| | `openapi-typescript` 7.13 + `openapi-fetch` 0.17 | `@hey-api/openapi-ts` 0.99 | `openapi-generator` 7.17 (`typescript-fetch`) |
|---|---|---|---|
| Runtime needed to generate | Node | Node | **Java** (the npm wrapper fails with `java: command not found`) |
| Generated code | 1 file, 136 lines (types only) | 16 files, 2,050 lines | 9 files, 947 lines |
| Runtime library | `openapi-fetch` (one file, ~20 kB unminified) | none (client copied into the output) | none (`runtime.ts` in the output) |
| Field renamed in the contract | `tsc` error | `tsc` error | `tsc` error |
| How calls are named | by path: `api.GET("/workflows/{id}")` | by operationId: `workflowsControllerFindOne()` | by operationId: `WorkflowsApi.workflowsControllerFindOne()` |
| Web APIs used at runtime | `fetch`, `Request`, `Headers` | `fetch`, `Request`, `Headers`, `FormData`, `TextDecoder` | `fetch` |
| Licence | MIT | MIT | Apache-2.0 |

Two problems found during the test, whichever option we pick:
- `openapi-typescript` and `@hey-api/openapi-ts` both crash with TypeScript 7 (they call the TypeScript compiler API, which 7 does not expose). Both work with TypeScript 5.9.
- By default, `openapi-typescript` 7 makes every property with a `default` required, request bodies included: `enabled` (default `true`) became mandatory in `POST /workflows`. The `--default-non-nullable false` option fixes it.

## Alternatives considered
- **`@hey-api/openapi-ts`**: one ready-made function per endpoint, plugins for TanStack Query and Zod. Rejected for this project:
  - it generates 15 times more code for the same contract;
  - it is still before 1.0, so a minor release may break the output and we would have to pin it exactly;
  - its function names come from the NestJS operationIds (`WorkflowsController_create` → `workflowsControllerCreate`), so renaming a controller method renames the client function in both apps, unless we customise operationIds on the server.

  Its extra plugins are not needed for the MVP.
- **`openapi-generator` (`typescript-fetch`)**: the most mature option, with generators for many languages. Rejected because it needs a Java runtime in CI and in the web and mobile Docker builds, only for this step (or a second Docker image in CI). It also generates class-based code tied to operationIds, like `@hey-api/openapi-ts`.
- **orval** (named in the W5 desk check of `tech-selection-frontend.md`): not evaluated. It is built around React Query/SWR hooks, and #55 limited the comparison to the three options above.

## Decision
**`openapi-typescript`** generates the TypeScript types from the server's OpenAPI description, and **`openapi-fetch`** makes the calls, in both `web/` and `mobile/`.

- Each client has an `npm run gen:api` script, roughly: `openapi-typescript <openapi.json> -o src/api/schema.d.ts --default-non-nullable false`. The input is the OpenAPI document the server exports (its path is fixed by M14). The output file is committed.
- Each client has one small module (`src/api/client.ts`) that does three things: create the client with `createClient<paths>({ baseUrl })` (on mobile, the address the user configured), add a middleware that sets `Authorization: Bearer …`, and export it. Screens import only this module.
- CI runs `gen:api` in both clients and fails if the generated file differs from the committed one (`git diff --exit-code`), then runs `tsc`. A contract change therefore shows up in the same PR as compile errors in each client that uses the changed part.
- `openapi-typescript` and `typescript@5` are dev dependencies; only `openapi-fetch` ships in the web bundle and the APK.
- Web and mobile each generate their own copy; there is no shared API package (ADR-0004).

## Consequences
- ➕ No Java anywhere. Generating takes well under a second, and CI and Docker only need Node.
- ➕ Almost nothing to review: one types file, and calls written as the real URL (`"/workflows/{id}"`), which matches the OpenAPI description and the server routes. Renaming a NestJS method does not change the client.
- ➕ A renamed or removed field is a `tsc` error in each client, in the same PR as the contract change (supports M14).
- ➕ Error bodies are typed too: the 400 `ValidationErrorDto` is available as `error` after a call.
- ➖ The types are not checked at runtime: if the server returns something that does not match its own description, the clients will not notice. We accept this and rely on the server's contract test (M14) to keep the description true.
- ➖ The generators need TypeScript 5 (they crash on TypeScript 7). We pin `typescript@5` for generation, and we will check it again before moving any client to TypeScript 7.
- ➖ The `--default-non-nullable false` option is easy to forget. Without it, every field with a default becomes required in request bodies. It is set once in the `gen:api` script.
- ➖ `openapi-fetch` is still before 1.0 (0.17): we pin the minor version and read the changelog before updating it.
- ➖ Not yet run inside the Expo app. The runtime uses only `fetch`, `Request` and `Headers`, which React Native provides, and not `URL`. M22a must check the first authenticated call on a device or emulator, and come back to this ADR if it fails.
- ➖ There are no ready-made functions per endpoint: each client writes its own thin wrappers (or hooks) where they help.
