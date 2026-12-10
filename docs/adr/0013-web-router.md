# 0013. Web client router

- **Status**: Proposed
- **Date**: 2026-12-09
- **Why this deserves a record**: every web screen is reached through the router, so changing it later means touching every page, link and auth guard.

## Context
ADR-0005 chose React + Vite (SPA, TypeScript strict) for the web client but did not name a router. M16a (#77) needs one before the placeholder pages, and M17a (login), M18 (services), M19 (builder) and M20 (runs) all build on it.

Constraints for this project:
- SPA served as static files by Caddy with an `index.html` fallback (ADR-0006): client-side routing only, no server rendering (the subject discourages full-stack frameworks, ADR-0005).
- One web developer, MVP on 14/12, final on 18/01: the router must work on the first day, with little boilerplate.
- Pages behind login (redirect to `/login` without a token), URL parameters (`/workflows/:id`), and search parameters for run history filters (F-monitoring).
- The builder is code-split (ADR-0005): routes must be lazy-loadable.
- ADR-0009 chose types that make a contract change fail at `tsc`. A broken in-app link should fail the same way.
- WCAG AA: focus and page title must be handled on navigation (done in our layout, whatever the router).

Evidence: on 2026-12-09 we built the same 3-route app (layout with nav, `/`, `/workflows`, `/workflows/:id` reading the parameter) on our `web/` setup (Vite 8, React 19, TypeScript 7 strict, oxlint), once per router, then renamed a link target to `/workflowz` and ran `tsc -b` again.

| | React Router 8.5 (library mode, `createBrowserRouter`) | TanStack Router 1.171 (code-based routes) |
|---|---|---|
| Builds with TypeScript 7 + Vite 8 | yes | yes |
| Bundle added (gzip, over 68 kB React baseline) | +31 kB | +26 kB |
| Typo in a link (`/workflowz`) | compiles, broken link at runtime | `tsc` error, with "Did you mean `/workflows`?" |
| Typed URL params | `useParams()` returns `string \| undefined` | `route.useParams()` typed from the path |
| Typed search params | no (manual parsing) | yes (`validateSearch`) |
| Auth guard | `loader` + `redirect` | `beforeLoad` + `redirect` |
| Lazy routes | `lazy` | `lazy` / `createLazyRoute` |
| Licence | MIT | MIT |
| Release pace | major every ~1 year (v6 → v7 → v8) | 1.x since 2023, frequent minor releases |

## Alternatives considered
- **React Router 8 (library mode)**: the most widely used React router, the simplest route config, and the one most tutorials use. Rejected for this project because in library mode links and params are untyped: a renamed route breaks at runtime, not at `tsc`, which goes against the approach of ADR-0009. Its typed routes need framework mode (Vite plugin, file conventions, server-oriented features), closer to the full-stack frameworks ADR-0005 put aside.
- **wouter**: very small (a few kB). Rejected because it has no typed links, no loaders or guards, and we would write more routing code ourselves.
- **No router (hand-written `history` + `switch`)**: rejected; we would rebuild nested layouts, lazy loading and guards ourselves for no gain.

## Decision
**TanStack Router** (`@tanstack/react-router`) with **code-based routes**, in `web/` only.

- Routes are declared in `src/router.tsx` with `createRootRoute` / `createRoute`; the router type is registered once (`declare module '@tanstack/react-router'`) so `<Link to>`, params and search params are checked by `tsc`.
- No file-based routing and no `@tanstack/router-plugin` for now: one less build plugin and generated file. We can switch later without changing pages.
- Protected pages sit under one layout route whose `beforeLoad` redirects to `/login` when there is no token.
- The builder route is lazy-loaded.
- The version is pinned with `~` (minor) and the changelog is read before updating.

## Consequences
- ➕ A wrong link, missing param or renamed route is a `tsc` error, as for API contract changes (ADR-0009).
- ➕ Typed search params for run history filters, without a parsing helper.
- ➕ Slightly smaller than React Router in our test (+26 kB vs +31 kB gzip).
- ➖ Less familiar than React Router: fewer tutorials and answers, and the mobile client (Expo Router) uses different concepts. We accept it because the web has one owner.
- ➖ Code-based routes are more verbose (`getParentRoute` on every route, one `declare module` block).
- ➖ Frequent minor releases: we pin the minor version and update on purpose.
- ➖ Route types can slow down `tsc` as the app grows; if it becomes a problem we move to the file-based plugin, which generates the tree.
