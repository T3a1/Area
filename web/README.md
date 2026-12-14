# AREA web client

React + Vite single-page app, TypeScript strict (ADR-0005), routed by TanStack Router (ADR-0013) and
styled with Tailwind CSS on the Blocs tokens (ADR-0023). It talks to the server only through the
OpenAPI client (ADR-0009).

## Run

```bash
npm ci
npm run dev        # http://localhost:5173, /api forwarded to http://localhost:8080
```

`npm run dev` forwards `/api` to the server, as Caddy does in Docker: start the server with
`docker compose up` first, or set `API_PROXY_TARGET` to another origin.

In Docker, the client is built and served by Caddy on port 8081 (`docker compose up`).

## Check

| Command | What it does |
|---|---|
| `npm run lint` | oxlint |
| `npm run typecheck` | `tsc -b` on the app, configs and tests |
| `npm test` | Node test runner: Blocs tokens match `docs/design/`, their contrast (WCAG AA), English and French resources match |
| `npm run test:e2e` | Playwright on the production build, with the API answered by each test (`e2e/support.ts`): every page in both languages, login and session, services, workflows and runs, the builder, the demo path from login to a run (`demo.spec.ts`), keyboard use, and axe finds no WCAG 2.2 A/AA violation (English and French, system in light and in dark mode: the client stays light). First run: `npx playwright install chromium` |
| `npm run build` | type-check and production build to `dist/` |
| `npm run gen:api` | regenerate `src/api/schema.d.ts` from `../server/src/openapi/openapi.json` |

## Layout

| Path | Content |
|---|---|
| `src/main.tsx`, `src/router.tsx` | Entry point and the route tree: public pages (`/login`, `/register`, `/forgot-password`, `/confirm`, `/auth/google`) and the pages behind login, which send a visitor to `/login?redirect=…` |
| `src/layouts/` | `RootLayout` (skip link, focus on page change), `AuthLayout` (public pages), `AppLayout` (sidebar, account, log out), `LanguageSwitch` |
| `src/ui/` | Shared components (`Button`, `ButtonLink`, `TextField`, `Card`, `Alert`, `Switch`, `StatusBadge`, `PageHeader`, `LoadError`, …) and their class helpers in `styles.ts` |
| `src/features/<feature>/` | One folder per feature: its pages, components and pure state helpers (`auth`, `dashboard`, `account`, `services`, `workflows`, `builder`) |
| `src/lib/` | Helpers shared by features: API error keys and `load`, `useLoaded`, date format, service pastels |
| `src/pages/` | Pages outside any feature (not found) |
| `src/styles/` | `app.css` (Tailwind, theme mapped to the Blocs tokens, base rules) and `blocs.css` (copy of the tokens) |
| `src/i18n/` | i18next setup and the resource files `locales/en.json`, `locales/fr.json` |
| `src/api/` | Server access: `client.ts` (the only module screens import), `session.ts`, generated `schema.d.ts` |
| `tests/` | Unit tests run by `node --test` (pure helpers of each feature, tokens, i18n) |
| `e2e/` | Playwright tests; `support.ts` holds the fake API answers, the signed-in session and the axe check |
| `tools/gen-api/` | Pinned generator for `gen:api`, in its own package (see below) |

## Server API

Screens call the server only through `api` from `src/api/client.ts`, typed by the generated
`src/api/schema.d.ts` (ADR-0009): a contract change shows up as a `tsc` error.

- **Base URL**: `/api` by default, which Caddy (Docker) and the Vite dev server forward to the server.
  `VITE_API_URL` overrides it when the client is served without that proxy.
- **Session**: the login token is kept in `localStorage` (key `area.session`) until it expires, and
  the client sends it as `Authorization: Bearer …`. A `401` on a request that carried it ends the
  session, and the app sends the user to the login page, back to the same page afterwards.
- **After a contract change**: run `npm run gen:api` and commit `src/api/schema.d.ts`. The generator
  lives in `tools/gen-api/` with its own lockfile because it needs TypeScript 5 as a peer, while the
  app is on TypeScript 7 (the generator crashes on 7); `gen:api` installs it with `npm ci` first.

## Design tokens

The client follows the AREA Blocs guidelines in [`docs/design/`](../docs/design/README.md): read them
before styling a screen. Style with Tailwind classes (ADR-0023): its default colours and radii are
replaced by the Blocs ones (`bg-violet`, `text-secondary`, `rounded-2xl`, …) and the Blocs text styles
are utilities (`type-screen-title`, `type-body`, …), so a value outside the charter has no class. No
per-feature CSS file: reuse `src/ui/` first.

- **Source**: `src/styles/blocs.css` is a copy of `docs/design/tokens.css` (the web build only sees
  `web/`). Never edit it: when the guidelines change, run
  `cp ../docs/design/tokens.css src/styles/blocs.css`. `tests/tokens.test.ts` fails if they differ.
- **Light only**: `ink` text and primary actions on `paper`, neutral blocks in `surface`. No dark theme
  (it would need an ADR).
- **Colour has a meaning**: `--violet` is the trigger, `--mint` the reactions and success, `--pink`
  failure. Workflow cards take the pastel of their trigger service (`src/lib/servicePastel.ts`),
  `surface` when paused. On a pastel, secondary text is `--text-secondary`, never `--text-muted`.
- **Contrast**: every colour pair the client draws is listed in `tests/tokens.test.ts` (4.5:1 for text,
  3:1 for outlines, focus and graphics). Add a pair there when you draw a new one.
- **Type**: Manrope, falling back to the system font (the font file is not loaded yet). Sizes and weights
  are the Blocs text styles (`docs/design`, section 4), written in px; `--font-mono` is for data (key
  paths, payloads), not labels.
- **Shapes**: rounded blocks, no shadows, no borders around cards; fields and secondary buttons have a
  2px `ink` outline; focus is a 2px `--accent` ring.

## Languages

Every user-facing string comes from `src/i18n/locales/` through `react-i18next` (ADR-0005); never
hardcode text in a component.

- **Add a string**: add the key to `en.json` and `fr.json`, then use `t('section.key')`. English is
  the reference type, so a key missing from `en.json` or misspelled in `t()` fails `npm run
  typecheck`; `tests/i18n.test.ts` fails if `fr.json` has a different set of keys, an empty value or
  different `{{placeholders}}`.
- **Starting language**: the saved choice (`localStorage`, key `area.language`), else the first
  browser language we support, else English. The switch in the sidebar saves the choice and
  updates `<html lang>`.
- **Add a language**: add `locales/<code>.json`, list it in `languages` in `src/i18n/index.ts`, and
  add it to the parity test and to `languages` in `e2e/smoke.spec.ts`.

## Accessibility checks

`e2e/smoke.spec.ts` runs `@axe-core/playwright` with the WCAG 2.2 A and AA rules on every page, in
both languages and both colour schemes; any violation fails the test. When you add a page, add it
to `publicPages` or `appPages` there.
