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
| `npm test` | Node test runner: design token contrast (WCAG AA) |
| `npm run test:e2e` | Playwright: every page loads, navigation and skip link work with the keyboard. First run: `npx playwright install chromium` |
| `npm run build` | type-check and production build to `dist/` |

## Layout

| Path | Content |
|---|---|
| `src/styles/tokens.css` | Design tokens: colours (light and dark), type scale, spacing, radii, focus |
| `src/styles/base.css` | Element defaults built on the tokens |
| `src/components/` | Shared components (`AppShell`: skip link, sidebar navigation, main region) |
| `src/pages/` | One component per screen; placeholders until each screen's issue |
| `tests/` | Unit tests run by `node --test` |
| `e2e/` | Playwright tests |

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
