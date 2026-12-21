# Project WBS (work breakdown structure)

> 🇫🇷 [project-wbs.fr.md](project-wbs.fr.md) · Status: **v3 (2026-12-21)**, Phase 3 replanned after the MVP: reviewed every Monday; changes are recorded at the bottom. Architecture: [`docs/architecture.md`](../docs/architecture.md).

Durations are in working days (0.5 = half a day). Tasks marked 🔴 are on the **critical path**: if one slips, a milestone slips. Owners follow the agreed split: Romane (web, accessibility), Léandre (server, engine, Docker), Thomas (mobile), David (auth, CI, secrets).

## Phase 1: Plan (23/11 → 01/12)

| ID | Task | Owner | Days | Predecessors | Start | End | Crit. |
|---|---|---|---|---|---|---|---|
| P01 | Register the team for all defenses (deadline 29/11 23:42) | ALL | 0.1 | — | 23/11 | 23/11 |  |
| P02 | Repository structure, branch protection on `main`, GitHub Project board with WIP limits | David | 0.5 | — | 23/11 | 23/11 |  |
| P03 | Read the subject together, agree selection criteria per layer and the spike timebox | ALL | 0.5 | — | 23/11 | 23/11 | 🔴 |
| P04 | Spike back-end: NestJS | Léandre | 0.5 | P03 | 24/11 | 24/11 | 🔴 |
| P05 | Spike back-end: ASP.NET Core | David | 0.5 | P03 | 24/11 | 24/11 |  |
| P06 | Spike back-end: FastAPI | Thomas | 0.5 | P03 | 24/11 | 24/11 |  |
| P07 | Spike web: React + React Flow | Romane | 0.5 | P03 | 24/11 | 24/11 |  |
| P08 | Spike web: Svelte + Svelte Flow | Romane | 0.5 | P03 | 25/11 | 25/11 |  |
| P09 | Spike mobile: Kotlin + Compose (+ AppAuth redirect) | Thomas | 0.5 | P03 | 25/11 | 25/11 |  |
| P10 | Spike mobile: Kotlin + Views (XML) | Thomas | 0.5 | P03 | 25/11 | 25/11 |  |
| P11 | Spike persistence: PostgreSQL (dedup, SKIP LOCKED, backup) | Léandre | 0.5 | P04 | 25/11 | 25/11 | 🔴 |
| P12 | Spike persistence: MongoDB | David | 0.5 | P05 | 25/11 | 25/11 |  |
| P13 | Spike auth: Google OIDC login + GitHub OAuth on the back-end candidate | David | 0.5 | P04 | 26/11 | 26/11 |  |
| P14 | Write every `SPIKE.md` and `spikes/DISTANCE.md` | ALL | 0.5 | P04–P12 | 26/11 | 26/11 | 🔴 |
| P15 | Score the decision matrices independently, discuss divergences > 2 points | ALL | 0.5 | P14 | 26/11 | 26/11 | 🔴 |
| P16 | Finalise the 3 technology selection documents (back, front, persistence) | Léandre, Romane, Thomas | 0.5 | P15 | 27/11 | 27/11 | 🔴 |
| P17 | Move ADRs 0002–0005 to Accepted (or revise them) | Romane | 0.5 | P16 | 27/11 | 27/11 | 🔴 |
| P18 | Review the services catalogue: keep services the team really uses | ALL | 0.5 | P13 | 26/11 | 26/11 |  |
| P19 | Feature selection and owners (done: 9 points) | ALL | 0.25 | — | 23/11 | 23/11 |  |
| P20 | Each member rewrites their architecture question | Each member | 0.25 | P14 | 27/11 | 27/11 |  |
| P21 | Project management document + board configured | David | 0.5 | P02 | 27/11 | 27/11 |  |
| P22 | Review this WBS, load every task into GitHub Projects with owner, dates and dependencies | Léandre | 1 | P16, P18, P19 | 28/11 | 28/11 | 🔴 |
| P23 | Plan defense rehearsal and final review | ALL | 0.5 | P17, P20, P21, P22 | 30/11 | 30/11 | 🔴 |
| ◆1 | **Milestone 1: Plan defense** | ALL | — | P23 | 01/12 | 01/12 | 🔴 |

## Phase 2: MVP (01/12 → 14/12)

| ID | Task | Owner | Days | Predecessors | Start | End | Crit. |
|---|---|---|---|---|---|---|---|
| M01 | Monorepo scaffolding (`server/`, `web/`, `mobile/`) + Docker Compose skeleton with PostgreSQL | Léandre | 1 | P17 | 01/12 | 01/12 | 🔴 |
| M02 | CI: lint + tests + build per component on every PR, failure visible | David | 1 | M01 | 02/12 | 02/12 |  |
| M03 | `.env.example` + gitleaks in CI (SYS-SECRETS v1) | David | 0.5 | M02 | 03/12 | 03/12 |  |
| M04 | Database schema v1 + migrations (users, identities, subscriptions, tokens, workflows, runs, events) | Léandre | 1 | M01 | 02/12 | 02/12 | 🔴 |
| M05 | Local auth: register, mail confirmation, login, sessions | David | 1.5 | M04 | 03/12 | 04/12 |  |
| M06 | OIDC login with Google | David | 1 | M05 | 05/12 | 05/12 |  |
| M07 | OAuth2 subscription framework + encrypted token storage (SEC-CRYPTO v1) | David | 2 | M05 | 06/12 | 07/12 |  |
| M08 | Node interface + registry (ENG-EXT) | Léandre | 1 | M04 | 03/12 | 03/12 | 🔴 |
| M09 | `about.json` generated from the registry | Léandre | 0.5 | M08 | 04/12 | 04/12 |  |
| M10 | Workflow model + save-time validation (structure, key paths) | Léandre | 1.5 | M08 | 04/12 | 05/12 | 🔴 |
| M11 | Engine: linear chain, condition, key-path substitution, run records | Léandre | 2 | M10 | 06/12 | 07/12 | 🔴 |
| M12 | Hook scheduler: polling, cursor, deduplication | Léandre | 1.5 | M11 | 08/12 | 09/12 | 🔴 |
| M13 | MVP services: GitHub (new issue, comment), Gmail (send), Discord (post), Timer | David | 2 | M07, M08 | 08/12 | 09/12 |  |
| M14 | OpenAPI served + Swagger UI + contract test in CI | Thomas | 1 | M02 | 03/12 | 03/12 |  |
| M15 | `GET /health` v1 (SYS-HEALTH) | Romane | 0.5 | M01 | 03/12 | 03/12 |  |
| M16 | Web: project setup, routing, design tokens, i18n (2 languages), axe in CI | Romane | 1.5 | M01 | 01/12 | 02/12 |  |
| M17 | Web: register / login / Google sign-in screens | Romane | 1.5 | M16, M05 | 04/12 | 05/12 |  |
| M18 | Web: services page (subscribe / unsubscribe) | Romane | 1 | M17, M07 | 09/12 | 09/12 |  |
| M19 | Web: builder v1 (trigger, condition, reactions, key-path picker) | Romane | 3 | M17, M10 | 06/12 | 08/12 | 🔴 |
| M20 | Web: workflow list + run history | Romane | 1 | M11 | 10/12 | 10/12 |  |
| M21 | Mobile: Expo project setup (React Native, TypeScript, `expo prebuild`), server-address setting, i18n string tables, base components | Thomas | 1.5 | M01 | 01/12 | 02/12 |  |
| M22 | Mobile: generated TypeScript API client + auth screens (incl. Google via `expo-auth-session`, PKCE) | Thomas | 2 | M21, M05, M14 | 05/12 | 06/12 |  |
| M23 | Mobile: services subscription (Custom Tabs via `expo-web-browser`) | Thomas | 1.5 | M22, M07 | 08/12 | 09/12 |  |
| M24 | Mobile: workflow list, enable/disable, runs | Thomas | 1.5 | M23, M11 | 09/12 | 10/12 |  |
| M25 | Docker Compose full stack + APK build service (release build `assembleRelease`, no EAS) | David | 1 | M02, M21 | 10/12 | 10/12 |  |
| M26 | ADRs: workflow engine, hook deduplication, token storage | Romane, Léandre | 0.5 | M12 | 10/12 | 10/12 |  |
| M27 | End-to-end MVP workflow (trigger + 2 reactions + 1 condition) on both clients | ALL | 1 | M12, M13, M19, M24, M25 | 11/12 | 11/12 | 🔴 |
| M28 | Technical documentation v1 + updated plan + analysis of changes | Léandre, David | 1 | M27 | 12/12 | 12/12 | 🔴 |
| M29 | Decide on the (last) feature-selection revision | ALL | 0.25 | M27 | 12/12 | 12/12 |  |
| M30 | MVP rehearsal + fallback demo recording | ALL | 0.5 | M28 | 13/12 | 13/12 | 🔴 |
| ◆2 | **Milestone 2: MVP defense** | ALL | — | M30 | 14/12 | 14/12 | 🔴 |

### MVP outcome (14/12)

Planned dates above are the baseline and are kept for comparison. Actual dates are the day the last issue of the task closed; evidence is the issue (and its PR).

| ID | Planned end | Actual | Evidence | Note |
|---|---|---|---|---|
| M01 | 01/12 | 08/12 | #56 | Started once the stack was accepted (07/12) |
| M02 | 02/12 | 09/12 | #57, #123 | |
| M03 | 03/12 | 14/12 | #58 | gitleaks scans every PR (#255); full-history scan moved to F08 |
| M04 | 02/12 | 09/12 | #59 | |
| M05 | 04/12 | 12/12 | #60, #61 | |
| M06 | 05/12 | 13/12 | #62 | |
| M07 | 07/12 | 11/12 | #63, #64 | Gmail connection and token refresh added on 14/12 (#217) |
| M08 | 03/12 | 09/12 | #65 | |
| M09 | 04/12 | 09/12 | #66 | Display names, icons and node schemas added on 13/12 (#187, #207) |
| M10 | 05/12 | 11/12 | #67, #68 | |
| M11 | 07/12 | 11/12 | #69, #70 | |
| M12 | 09/12 | 11/12 | #71, #72 | Engine chain M04 → M12 done in 3 days instead of 8 |
| M13 | 09/12 | 11/12 | #73, #74 | |
| M14 | 03/12 | 11/12 | #75 | |
| M15 | 03/12 | 15/12 | #76 | Database and hook scheduler checks, 503, 1 s bound (#266); OIDC check (#263) approved in #270 but merged into another branch, not on `main`: see F09 |
| M16 | 02/12 | 13/12 | #77, #78, #211 | Blocs brand guidelines applied (unplanned, see change log) |
| M17 | 05/12 | 14/12 | #79, #80 | |
| M18 | 09/12 | 14/12 | #81 | |
| M19 | 08/12 | 14/12 | #82, #83, #84, #239 | Canvas replaced by a three-step form (see change log) |
| M20 | 10/12 | 13/12 | #192, #85 | |
| M21 | 02/12 | 12/12 | #86, #87 | |
| M22 | 06/12 | 13/12 | #88, #89 | |
| M23 | 09/12 | 14/12 | #90, #91 | |
| M24 | 10/12 | partly | #92, #186 done; #93 (run history) open | |
| M25 | 10/12 | 09/12 | #94 | Done by David, a day early |
| M26 | 10/12 | partly | #95 done (ADR-0015); #96 open | The team agreed on 21/12 to accept ADR-0014 and the other proposed ADRs |
| M27 | 11/12 | partly | #99 done; #97, #98, #100 open | |
| M28 | 12/12 | partly | #101 done on 14/12; #102 open | The auth section (#257) was merged into the branch of #250, not into `main`: see F19 |
| M29 | 12/12 | open | #103–#106 | |
| M30 | 13/12 | open | #107–#110 | |

## Phase 3: Final product (15/12 → 18/01)

Plan revised on 21/12. During the holidays (**22/12 → 03/01**) everyone works when available: tasks have an order, not a date. Fixed dates start again on **04/01**. Weekend **09–10/01** is a buffer.

- **Take your tasks from top to bottom.** "First" tasks come before the others: they unblock the rest of the team.
- **Hard dependencies** are the only ones that stop a task. For everything else, start from the API contract.
- **Baseline** is the estimate of the initial plan, kept for comparison.

| ID | Task | Owner | Days | Baseline | Hard dependencies | Window | Crit. |
|---|---|---|---|---|---|---|---|
| F01 | MVP retrospective + plan update (this revision) | ALL | 0.25 | 0.5 | ◆2 | 21/12 | 🔴 |
| F23 | Contract PR: dead-letter routes (list, replay), Microsoft sign-in routes, their migration; `501` until implemented | Léandre | 0.5 | new | — | first | 🔴 |
| F24 | OAuth providers for Google Calendar, Outlook, Spotify and Gmail read access; provider apps created; variables documented | David | 0.5 | new | — | first | 🔴 |
| F25 | Team rules against waiting (second owners, contract first), issues of this phase | Léandre | 0.5 | new | — | first |  |
| F09 | SYS-HEALTH: bring the OIDC check (#270) to `main` (#263) | Romane | 0.25 | 1 | — | first |  |
| F03a | Service: Google Calendar | Léandre | 0.5 | 3 (F03) | F24 (real test only) | 22/12 → 03/01 | 🔴 |
| F03b | Service: Outlook + Microsoft To Do | Léandre | 1 | F03 | F24 (real test only) | 22/12 → 03/01 | 🔴 |
| F26 | Actions: Discord new message, Timer every day at HH:MM | Léandre | 0.5 | new | — | 22/12 → 03/01 |  |
| F17 | CD: automatic deployment without manual steps | Léandre | 1 | 2 | — | 22/12 → 03/01 |  |
| F04 | Services: Spotify, Weather, extra GitHub nodes (new pull request, push, create an issue) | David | 1 | 2 | F24 (real test of Spotify only) | 22/12 → 03/01 |  |
| F27 | Action: Gmail new mail | David | 0.5 | new | F24 (real test only) | 22/12 → 03/01 |  |
| F02a | Microsoft OIDC login + identity linking rules (server) | David | 1 | 1.5 (F02) | F23 | 22/12 → 03/01 |  |
| F28 | CI: Playwright and axe (#149), generated API client up to date (#205) | David | 0.5 | new | — | 22/12 → 03/01 |  |
| F07 | SEC-CRYPTO: before/after dump, key rotation, log check, evidence note | David | 1 | 2 | — | 22/12 → 03/01 |  |
| F08 | SYS-SECRETS: history scan, log grep, evidence | David | 0.5 | 1 | — | 22/12 → 03/01 |  |
| F05 | ENG-RETRY: configurable policy, backoff, idempotency keys | Thomas | 1.5 | 3 | F23 | 22/12 → 03/01 |  |
| F06a | ENG-RETRY: dead-letter store and replay API (server) | Thomas | 1 | 2 (F06) | F05 | 22/12 → 03/01 |  |
| F02c | Mobile: Microsoft sign-in button | Thomas | 0.25 | F02 | F23 | 22/12 → 03/01 |  |
| F11 | Builder v2: check branches, mapping, validation errors and ≥ 4 reactions; complete what is missing; e2e tests (#240) | Romane | 1.25 | 3 | — | 22/12 → 03/01 |  |
| F06b | ENG-RETRY: dead-letter view and replay (web) | Romane | 0.5 | F06 | F23 | 22/12 → 03/01 |  |
| F02b | Web: Microsoft sign-in button | Romane | 0.25 | F02 | F23 | 22/12 → 03/01 |  |
| F18 | ADRs finalised: rejected alternatives justified for this project, ADR-0005 updated | Romane | 0.5 | 0.5 | — | 22/12 → 03/01 |  |
| F29 | Integration point: everything ready is on `main`, fresh stack started together, remaining tasks shared again; end-to-end check (#97, #98, #100) | ALL | 0.25 | new | — | 04/01 | 🔴 |
| F12 | Demo workflow with ≥ 4 reaction nodes (bug triage) | Léandre | 0.5 | 1 | F03 | 04/01 → 06/01 | 🔴 |
| F10 | ENG-EXT: last node in an isolated commit, live-add rehearsal | Léandre | 0.5 | 2 | F04 | 05/01 → 07/01 | 🔴 |
| F13 | Mobile parity: every service checked on a phone, run details (#93) | Thomas | 1 | 3 | — | 05/01 → 07/01 |  |
| ◆ | **Feature freeze**: fixes only afterwards | ALL | — | new | F02 → F13 | 08/01 | 🔴 |
| F14 | i18n complete on the whole main flow, both clients | Romane, Thomas | 0.5 | 1 | freeze | 11/01 |  |
| F15 | WCAG AA audit of both clients, fixes, audit report | Romane, Thomas | 2 | 2 | freeze | 11/01 → 13/01 |  |
| F16 | Unit + functional tests on success and failure paths, with each task | ALL | 4 | 4 | — | → 13/01 |  |
| F19 | README, HOWTOCONTRIBUTE, technical docs (failure semantics, persistence, feature→criteria map), auth section (#102), working method (#261) | Léandre, David | 1.5 | 2 | freeze | 11/01 → 13/01 | 🔴 |
| F20 | Final planning artifacts + post-mortem | ALL | 1 | 1 | F19 | 14/01 | 🔴 |
| F21 | Presentation, live demo script, fallback recording | ALL | 1.5 | 1.5 | F12, F15, F20 | 15/01 → 16/01 | 🔴 |
| F22 | Final delivery (before 23:42) | ALL | 0.5 | 0.5 | F21 | 17/01 | 🔴 |
| ◆3 | **Milestone 3: Final defense** | ALL | — | — | F22 | 18/01 | 🔴 |

### Baseline (initial plan)

Kept for comparison; the table above replaces it.

| ID | Task | Owner | Days | Predecessors | Start | End | Crit. |
|---|---|---|---|---|---|---|---|
| F01 | MVP retrospective + plan update | ALL | 0.5 | ◆2 | 15/12 | 15/12 | 🔴 |
| F02 | Microsoft OIDC login + identity linking rules | David | 1.5 | F01 | 16/12 | 17/12 |  |
| F03 | Services: Google Calendar, Outlook + Microsoft To Do | Léandre | 3 | F01 | 16/12 | 18/12 | 🔴 |
| F04 | Services: Spotify, Weather, extra GitHub actions | David | 2 | F02 | 18/12 | 21/12 |  |
| F05 | ENG-RETRY: configurable policy, backoff, idempotency keys | Thomas | 3 | M11 | 16/12 | 18/12 |  |
| F06 | ENG-RETRY: dead-letter store, replay API, web view | Thomas | 2 | F05 | 05/01 | 06/01 |  |
| F07 | SEC-CRYPTO: before/after dump, tamper detection, key rotation, log check, evidence note | David | 2 | M07 | 04/01 | 05/01 |  |
| F08 | SYS-SECRETS: history scan, log grep, fresh-clone test, evidence | David | 1 | M03 | 06/01 | 06/01 |  |
| F09 | SYS-HEALTH: OIDC + scheduler checks, 1 s bound, 503, no leaks | Romane | 1 | M15 | 16/12 | 16/12 |  |
| F10 | ENG-EXT: `HOWTOCONTRIBUTE.md`, last node in an isolated commit, live-add rehearsal | Léandre | 2 | F03 | 05/01 | 06/01 | 🔴 |
| F11 | Builder v2: data-mapping UX, validation errors, condition branches, ≥ 4 reactions | Romane | 3 | M19 | 17/12 | 21/12 |  |
| F12 | Demo workflow with ≥ 4 reaction nodes (bug triage) | Léandre | 1 | F03, F11, F10 | 07/01 | 07/01 | 🔴 |
| F13 | Mobile parity: every service subscribable, run details | Thomas | 3 | M24, F03, F04 | 21/12 | 04/01 |  |
| F14 | i18n complete on the whole main flow, both clients | Romane, Thomas | 1 | F11, F13 | 11/01 | 11/01 |  |
| F15 | WCAG AA audit of both clients, fixes, audit report | Romane, Thomas | 2 | F14 | 12/01 | 13/01 |  |
| F16 | Unit + functional tests on success and failure paths (ongoing) | ALL | 4 | F05 | 04/01 | 08/01 |  |
| F17 | CD: automatic deployment without manual steps | Léandre | 2 | M25 | 07/01 | 08/01 |  |
| F18 | ADRs finalised (≥ 3, supersessions linked) | Romane | 0.5 | F10 | 08/01 | 08/01 |  |
| F19 | README, HOWTOCONTRIBUTE, technical docs (failure semantics, persistence, feature→criteria map) | Léandre, David | 2 | F10, F17 | 12/01 | 13/01 | 🔴 |
| F20 | Final planning artifacts + post-mortem | ALL | 1 | F19 | 14/01 | 14/01 | 🔴 |
| F21 | Presentation, live demo script, fallback recording | ALL | 1.5 | F12, F15, F20 | 15/01 | 16/01 | 🔴 |
| F22 | Freeze and final delivery (before 23:42) | ALL | 0.5 | F21 | 17/01 | 17/01 | 🔴 |
| ◆3 | **Milestone 3: Final defense** | ALL | — | F22 | 18/01 | 18/01 | 🔴 |

## Critical path

P03 → P04 → P11 → P14 → P15 → P16 → P17 → M01 → M04 → M08 → M10 → M11 → M12 → M27 → M28 → M30 → ◆2 → F01 → F24 → F03 → F12 → freeze (08/01) → F19 → F20 → F21 → F22 → ◆3

The **workflow engine chain (M04 → M12)** owned by Léandre is the spine of the project: the builder (M19), the services (M13) and the mobile lists (M24) all wait for it. The web builder (M19) has almost no float either.

## Schedule analysis

- **Can slip by two days without moving a milestone**: M15 (`/health` v1), P10 (Views spike), M26 (ADRs), F09 (SYS-HEALTH completion). They have several days of float.
- **Moves everything the moment it slips by one hour**: M11 (engine). M27 (end-to-end MVP) starts the day after M12 ends and the MVP defense is fixed.
- **Two tasks fighting over the same person**:
  - Léandre on 08–09/12: hook scheduler (M12) and MVP services (M13). Resolved by giving M13 to David, with Léandre reviewing.
  - Romane on 24–25/11 and 06–10/12: both web spikes, then builder + services page + history. Risk accepted; Thomas can take M20 if Romane is late.
  - David carries auth, OAuth, CI, secrets and two security features: watch at each weekly review. The Docker tasks (M01, M25, F17) moved to Léandre on 2026-12-07; Thomas can take M25 (APK build) if needed.
  - Léandre on 10/12 (M25 + M26, 1.5 days) and 07–08/01 (F17 over F12 and F16): accepted with unchanged dates; M26 or the APK part of M25 is the first to hand over if the day slips.
- **Phase 3 (revised 21/12)**: own tasks plus the shared part (F01, F16, F20–F22, F29) come to about 10.25 days for Léandre and David, 9.5 for Thomas and 8.5 for Romane, with 10 working days after the holidays. The freeze of 08/01 holds only if each member does about 2 days during the holidays. Remaining tasks are shared again on 04/01.
- **Coding estimates are about halved** against the baseline: the engine chain took 3 days instead of 8 in Phase 2. Work that does not speed up keeps its estimate: provider consoles, accessibility audit, phone checks, rehearsals, post-mortem.

## Risks

| Risk | Impact | Mitigation |
|---|---|---|
| Third-party OAuth app approval / quotas (Google, Microsoft) | Service unusable at demo | Create apps in week 1, use test users, keep a fallback recording |
| Engine late (critical path) | MVP fails | Engine scope frozen at "linear + 1 condition"; Thomas helps on tests |
| Accessibility left to the end | Final requirement missed | axe in CI from M16, audit F15 planned early enough to fix |
| Holiday break | ~2 weeks lost | Nothing critical scheduled over it; F13 split around it |
| A 2-point feature is not complete (ENG-RETRY starts from zero) | 7 points, under the minimum of 8 | F05 early in the holidays; criteria checked on 04/01 |
| Google and Microsoft connections expire while the provider app is in test mode | Demo fails | Check the app status in F24; reconnect the day before the defense; fallback recording |

## Change log

| Date | Change | Reason | Cost |
|---|---|---|---|
| 2026-11-23 | v1 | Initial plan | — |
| 2026-11-30 | Two mobile spikes added: React Native with Expo (P10a, #35) and Flutter (P10b, #36). Kotlin + Views (P10, #12) not run. | The Compose spike (#11) showed that the framework rule had been misread: it only forbids one framework building both clients, so cross-platform frameworks became valid candidates. | Two extra spikes for Thomas (React Native 3 h timebox, Flutter 40 min); Views dropped because it shares the native learning curve of Compose. |
| 2026-11-30 | ADR-0003 PostgreSQL accepted after both persistence spikes (P11b, #40). | PostgreSQL passed the deduplication and `SKIP LOCKED` checks (#13, #14). | None. |
| 2026-11-30 | Back-end spike ASP.NET Core (P05, #7) not run. | The NestJS spike (#6) reached every step (5/5) and its contract test caught a real bug; the team kept the provisional choice. | ASP.NET Core's lead on maturity and built-in auth stays untested (ADR-0002). |
| 2026-12-01 | Mobile proposal changed from Kotlin + Compose to Flutter (#45). | All three mobile spikes reached every step; Compose had the steepest learning curve for a single mobile developer. | ADR-0004 and tech selection part B rewritten. |
| 2026-12-07 | Stack accepted (ADR-0002, 0004, 0005, PR #49): NestJS, PostgreSQL, React + React Flow for web, **React Native with Expo** for mobile instead of Flutter. P17 done by Léandre (taken over from Romane with her agreement). | One language (TypeScript) for the server and both clients, so any member can review any PR; React Native had the best OAuth result of the spikes (PKCE and `state` built in). Svelte showed no technical advantage over React. | React Native has the lowest mobile matrix score (65/85 against 68 and 67). Standalone APK needs a release build (M25 heavier); strings live in TypeScript tables instead of Android resources; our reading of the framework rule (React and React Native are two frameworks) must hold. M21–M25 reworded for Expo. |
| 2026-12-07 | Docker tasks M01 (monorepo + Compose skeleton), M25 (full Compose stack + APK build) and F17 (CD) move from David to Léandre. | Léandre takes all the Docker work; David keeps auth, OAuth, CI (M02), secrets (M03) and the MVP services (M13), a load already flagged in the schedule analysis. | Dates unchanged. Léandre's load rises: M01 sits just before his critical chain (M04 → M12), 10/12 holds 1.5 days (M25 + M26), and F17 overlaps F12 (critical) and F16. Agreed by David and the team. |
| 2026-12-08 | Phase 2 started one week late: ADRs 0002, 0004 and 0005 accepted on 07/12 (P17 was planned on 27/11), ADRs 0006–0009 on 08/12, M01 done on 08/12 instead of 01/12 (#49, #56, #120). | The mobile choice changed twice (Compose, Flutter, then React Native), and the code could not start before the ORM, workflow format, client generator and deployment decisions (ADR-0006 to 0009). | Phase 2 shrank from 10 to 6 days (08/12 → 14/12) with the milestone date kept. Tasks ran in parallel instead of in sequence; the engine chain M04 → M12 took 3 days (09–11/12) instead of 8. |
| 2026-12-08 | M25 (full Compose stack + APK build) moves from Léandre to David (#94, done on 09/12 by #131). | Agreed with David on 08/12: it builds on his CI work (M02, #57) while Léandre was on the engine chain. | None on dates: M25 closed a day early. Léandre keeps M01 and F17. |
| 2026-12-08 | Every MVP task loaded as issues of at most one day: M05, M07, M10–M13, M16, M17, M19, M21–M24 split into a/b/c/d issues; M26–M30 split per member. | One issue = one branch = one PR (`WORKFLOW.md`); a one-day issue shows a slip the same day. | More issues to track on the board (about 60 for Phase 2). |
| 2026-12-09 | Release-please, version tags and a PR title check added (ADR-0010, #129, #138). Not in the plan. | Each defense shows a numbered version with its change log; Conventional Commits are checked on every PR. | The first run published 1.0.0 instead of 0.1.0 and had to be corrected (#140, #143, #144). Releases 0.1.0 to 0.4.0 since. |
| 2026-12-13 | Server endpoints added at the clients' request (mobile, ahead of F13: #187–#190; web: #192, #207): `GET /me` (#189), `lastRun` on workflows (#188), run history with step details (#192, #230), display names, icons and schemas in `about.json` (#187, #207), service to reconnect on a failed run (#190). | The list, history and builder screens needed data that the contract did not have. Each went through the OpenAPI contract and its test. | About 7 small server PRs on 13–14/12, on Léandre's time planned for M27. |
| 2026-12-13 | Blocs brand guidelines (#181) applied to the web (#211) and the mobile app (icon, splash screen, startup animation, Manrope font: #219–#222, ADRs 0019–0022), then mockups for both clients (#242, #244). Not in the plan. | One visual identity on both clients for the demo, and the mockups as the reference for the final product (F11, F13). | Four mobile issues done on 14/12 while the mobile run history (M24b, #93) stayed open; one extra web issue (#211). Four extra ADRs. |
| 2026-12-14 | Web builder: the React Flow canvas (M19a, M19b: #158, #201) is replaced by a three-step form (trigger, condition, reactions) with Tailwind on the Blocs tokens (#246, ADR-0023 proposed). M19c, M19d and the web part of M27 move from Romane to Léandre (#84, #239, #99). | The workflow format has a fixed shape (ADR-0008), so a free canvas let users draw graphs the server cannot store; connecting nodes with the keyboard already needed a side form (ADR-0005). The mockups (#245) used a step form. | The canvas work of M19a–b is replaced; ADR-0005 still names React Flow and must be updated; the builder and demo end-to-end tests are out of date (handed to Thomas in #246); M27 web closed on the defense day. |
| 2026-12-14 | At the MVP defense, still open: M27 server, services and mobile (#97, #98, #100), M03 (#58), M15 (#76), M24b (#93), M26-R (#96), M29 (#103–#106). | Consequence of the one-week late start above; work went first to the critical path and the demo flow. | Carried into F01 (MVP retrospective, 15/12): each open issue is closed or rescheduled there. M28 written before M27 closed (#101). |
| 2026-12-21 | Phase 3 replanned (v3): two unblocking tasks first (F23 contract, F24 OAuth providers), independent tasks without dates during the holidays, integration on 04/01, feature freeze on 08/01. F02, F03 and F06 split; F26 and F27 cover three Actions of the catalogue that no task had. | Phase 3 had not started on 21/12 (F01, F02, F03, F05 and F09 were due by 18/12). Members often waited for each other: 7 of 11 delivered cross-area requests took 11 to 22 h, and 23 of 90 pull requests waited more than 10 h. Several dependencies were not real: both clients read the services from `about.json`, so a new service needs no client task. | F03 moves from 18/12 to the holidays; work during the holidays becomes necessary instead of optional. |
| 2026-12-21 | Feature selection kept as is (9 points) and frozen (M29). | The MVP was the last milestone where it could change. | One point of margin over the minimum of 8. |
| 2026-12-21 | Pull requests always target `main`; no more stacked pull requests. | #194, #257 and #270 were merged into another branch, so their content did not reach `main` (#194 was recovered by #231). | #257 and #270 have to be redone (F19, F09). |
