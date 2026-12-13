# AREA web client

React + Vite single-page app, TypeScript strict (ADR-0005). It talks to the server only through the
OpenAPI client (ADR-0009).

## Run

```bash
npm ci
npm run dev        # http://localhost:5173
```

In Docker, the client is built and served by Caddy on port 8081 (`docker compose up`).

## Check

| Command | What it does |
|---|---|
| `npm run lint` | oxlint |
| `npm run typecheck` | `tsc -b` on the app, configs and tests |
| `npm test` | Node test runner: design token contrast (WCAG AA), English and French resources match |
| `npm run test:e2e` | Playwright: every page loads in both languages, navigation, skip link and language switch work with the keyboard, and axe finds no WCAG 2.2 A/AA violation on any page (English and French, light and dark). First run: `npx playwright install chromium` |
| `npm run build` | type-check and production build to `dist/` |
| `npm run gen:api` | regenerate `src/api/schema.d.ts` from `../server/src/openapi/openapi.json` |

## Layout

| Path | Content |
|---|---|
| `src/styles/tokens.css` | Design tokens: colours (light and dark), type scale, spacing, radii, focus |
| `src/styles/base.css` | Element defaults built on the tokens |
| `src/components/` | Shared components (`AppShell`: skip link, sidebar navigation, main region; `LanguageSwitch`) |
| `src/i18n/` | i18next setup and the resource files `locales/en.json`, `locales/fr.json` |
| `src/api/` | Server access: `client.ts` (the only module screens import), `session.ts`, generated `schema.d.ts` |
| `src/auth/` | Register, confirm and login screens |
| `src/pages/` | One component per screen; placeholders until each screen's issue |
| `tests/` | Unit tests run by `node --test` |
| `e2e/` | Playwright tests |
| `tools/gen-api/` | Pinned generator for `gen:api`, in its own package (see below) |

## Server API

Screens call the server only through `api` from `src/api/client.ts`, typed by the generated
`src/api/schema.d.ts` (ADR-0009): a contract change shows up as a `tsc` error.

- **Base URL**: `/api` by default, which Caddy forwards to the server in Docker. For `npm run dev`,
  set `VITE_API_URL` to the server origin, e.g. `VITE_API_URL=http://localhost:8080 npm run dev`.
- **Session**: the login token is kept in `localStorage` (key `area.session`) until it expires, and
  the client sends it as `Authorization: Bearer …`.
- **After a contract change**: run `npm run gen:api` and commit `src/api/schema.d.ts`. The generator
  lives in `tools/gen-api/` with its own lockfile because it needs TypeScript 5 as a peer, while the
  app is on TypeScript 7 (the generator crashes on 7); `gen:api` installs it with `npm ci` first.

## Design tokens

Use the tokens, never raw values, in component CSS.

- **Colours** come in pairs that `tests/tokens.test.ts` checks: 4.5:1 for text, 3:1 for control
  outlines and focus. When you add a colour used for text or a control, add its pair to the test.
- **Node roles** have their own colours, with the same meaning on every screen: `--color-trigger`
  (the action that starts a workflow), `--color-condition`, `--color-reaction`, each with a `-soft`
  background.
- `--color-border` is for decorative separators only; inputs and buttons use `--color-border-strong`.
- **Type**: system fonts; `--font-mono` is for data (key paths, payloads), not for labels.
  Major-third scale from `--text-sm` to `--text-2xl`; keep text blocks within `--measure`.
- **Spacing** follows a 4px grid (`--space-1` … `--space-12`).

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
to the `pages` list there.
