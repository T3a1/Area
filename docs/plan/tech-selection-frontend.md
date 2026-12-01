# Technology selection: front-end (web + mobile)

> 🇫🇷 [tech-selection-frontend.fr.md](tech-selection-frontend.fr.md) · Status: **Draft: web choice open, mobile choice provisional (spikes due 30/11)** · Owners: Romane (web), Thomas (mobile)

## 0. Constraints that shape both choices

- Clients only handle presentation and interaction; **all business rules live on the server**. Both clients consume the same OpenAPI contract.
- **School rule: no framework that builds both web and mobile** (React Native, Flutter, Ionic/Capacitor, Kotlin/Compose Multiplatform…). Web and mobile are two separate codebases.
- No full-stack web framework (Next.js, Nuxt, SvelteKit in SSR mode…): the web client is a **single-page application** served as static files.
- **WCAG 2.x level AA** on both clients, with a committed audit report.
- **At least two languages** across the whole main flow (registration → AREA creation).
- The **builder** (editing nodes and data mapping) is **web only**. Mobile lists workflows, enables/disables them and shows their runs.
- Mobile targets **Android**, with a configurable server address, and must be buildable as an installable APK inside the Docker Compose stack.

---

## Part A: Web client

### A.1 Candidates

| Candidate | Why it is on the list |
|---|---|
| **React + Vite + TypeScript** | Largest ecosystem; **React Flow** (xyflow) for a node-graph builder; **React Aria** / Radix for accessible components; `react-i18next`; mature testing (Testing Library, Playwright). |
| **Svelte 5 + Vite + TypeScript** (SPA, no SvelteKit SSR) | One member already used Svelte; less boilerplate, small bundles; **Svelte Flow** (same xyflow team); `svelte-i18n`; built-in a11y compiler warnings. |
| **Vue 3 + Vite + TypeScript** | Gentle learning curve, Vue Flow for graphs, `vue-i18n`; good middle ground. |

Angular was considered but rejected for this project: heavy for a 4-person, 8-week project where only one person works full-time on the web client.

### A.2 Criteria

Weights: **3** = could make the project fail, **2** = significant cost or risk, **1** = nice to have.

Rules: every candidate of a layer is scored on the same criteria. Each measure says where the evidence comes from: **Spike step n** = a target of the layer in [`spikes/README.md`](../../spikes/README.md#targets-per-layer), reached within the timebox; **Desk check** = a check outside the timebox (documentation, release notes, CVE history), done the same way for every candidate.

| # | Criterion | Weight | Measure |
|---|---|---|---|
| W1 | Builder feasibility (graph/list editing, data mapping UI) | 3 | Spike step 2: 3-node graph editable |
| W2 | Accessibility (WCAG AA, keyboard-only editing, ARIA) | 3 | Spike steps 2 (keyboard only) and 4 (axe/Lighthouse score) |
| W3 | Internationalisation | 2 | Spike step 3: runtime language switch |
| W4 | Security (XSS-safe defaults, no `eval`, CSP compatibility, dependency count) | 2 | Desk check: default escaping, need for `dangerouslySetInnerHTML`/`{@html}`, `npm audit` |
| W5 | OpenAPI client generation (typed API calls) | 2 | Desk check: openapi-typescript / orval works out of the box |
| W6 | Team skill and design workflow (Romane) | 2 | Spike: Romane's comfort + time log |
| W7 | Testing tooling | 1 | Desk check: component + E2E test written |

### A.3 Comparison (provisional)

| Criterion (weight) | React | Svelte | Vue |
|---|---|---|---|
| W1 Builder (3) | 5 | 4 | 4 |
| W2 Accessibility (3) | 5 | 4 | 4 |
| W3 i18n (2) | 5 | 4 | 5 |
| W4 Security (2) | 4 | 4 | 4 |
| W5 OpenAPI client (2) | 5 | 5 | 5 |
| W6 Team skill (2) | _Romane_ | _Romane_ | _Romane_ |
| W7 Testing (1) | 5 | 4 | 4 |
| **Weighted total excl. W6 (max 65)** | **63** | **54** | **56** |

Reading: React leads on ecosystem (builder and accessible components), Svelte has the member experience and simplicity. **W6 is decisive and must be scored by Romane after the spike.**

### A.4 Decision

**Open: React or Svelte, decided after the 40-minute `spikes/web-react/` spike and Romane's W6 score; Svelte is scored by desk check (see [`spikes/README.md`](../../spikes/README.md#spikes)).** Common choices regardless of framework: Vite, TypeScript strict, API client generated from the OpenAPI description, Playwright for E2E, axe-core in CI.

---

## Part B: Android client

### B.1 Candidates

| Candidate | Why it is on the list |
|---|---|
| **Kotlin + Jetpack Compose** | Google's recommended modern UI toolkit; declarative (close to web frameworks mentally); accessibility via `semantics`; Material 3; strong tooling. Spiked in #11. |
| **Kotlin + Android Views (XML)** | The historical toolkit; huge amount of documentation; very stable. Not spiked (#12). |
| **Java + Android Views** | Language some members may know from school; same toolkit as above. Not spiked. |
| **React Native (Expo)** | One JS/TypeScript codebase on top of the native Android project; large ecosystem. Spiked in #35. |
| **Flutter** | Dart and its own rendering engine; declarative widgets; hot reload; iOS possible later. Spiked in #36. |

School rule: a framework that builds both the web and the mobile client is forbidden, so web and mobile must use different frameworks (see section 0 and ADR [0004](../adr/0004-mobile-client.md); to be confirmed, #11). Flutter and React Native are allowed for mobile because the web client uses neither; React Native would be borderline if web is React. Ionic/Capacitor and Compose Multiplatform stay excluded (one codebase for web and mobile).

### B.2 Criteria

Same weights and rules as [A.2](#a2-criteria).

| # | Criterion | Weight | Measure |
|---|---|---|---|
| M1 | Accessibility (TalkBack, touch targets, contrast, font scaling) | 3 | Spike steps 1–2: screens built; desk check: platform accessibility support (no TalkBack audit in the spikes) |
| M2 | Productivity for list/detail/settings screens | 3 | Spike steps 1–2: settings and result screens built within the timebox (list/detail screens: desk check) |
| M3 | OAuth / OIDC on mobile (Custom Tabs, deep links, PKCE, `state`) | 3 | Spike step 4 |
| M4 | i18n | 2 | Spike step 3: platform string resources or equivalent per locale |
| M5 | API client from OpenAPI (openapi-generator or equivalent) | 2 | Desk check: a generator exists for the language |
| M6 | Learning curve for Thomas | 2 | Spike: time log and verdict |
| M7 | Headless build in Docker (APK) | 1 | Spike step 5; desk check: command-line build in a container |
| M8 | iOS from the same code (bonus in the subject) | 1 | Desk check: the framework targets iOS. Added after the spikes. |

### B.3 Comparison (after the spikes)

Only the three spiked candidates are scored (`spikes/DISTANCE.md`, each `SPIKE.md`). Kotlin + Views and Java + Views were not spiked (#12), so they are not scored: they use the same native Android toolchain as Compose, with a more verbose UI model. Individual team scores: #19.

| Criterion (weight) | Kotlin + Compose | React Native (Expo) | Flutter |
|---|---|---|---|
| M1 Accessibility (3) | 4 | 3 | 3 |
| M2 Productivity (3) | 4 | 4 | 5 |
| M3 OAuth (3) | 5 | 5 | 3 |
| M4 i18n (2) | 5 | 3 | 4 |
| M5 OpenAPI client (2) | 5 | 4 | 4 |
| M6 Learning curve (2) | 2 | 4 | 5 |
| M7 Docker build (1) | 4 | 2 | 3 |
| M8 iOS bonus (1) | 1 | 5 | 5 |
| **Weighted total (max 85)** | **68** | **65** | **67** |
| *Total without M8 (max 80)* | *67* | *60* | *62* |

Why these scores: Compose used AppAuth with PKCE and Android string resources, but its learning curve was the steepest (verdict #11). React Native's `expo-auth-session` handles PKCE and `state`, but strings live in JS tables and a standalone APK needs a release build. Flutter gave the shortest, most readable code (one page, 125 lines) and the easiest learning, but its spike used no PKCE and no `state` check, and its SDK is heavy (~2 GB). Flutter and React Native can also build an iOS app from the same code (M8).

### B.4 Decision

**Flutter** (Dart, Material 3), `shared_preferences` for the server address, `http` plus a client generated from the OpenAPI description, `flutter_web_auth_2` for the OAuth redirect, Flutter localization (English, French). See ADR [0004](../adr/0004-mobile-client.md).

Why Flutter although Compose scores 1 point higher (5 without the iOS bonus): all three spiked candidates reached every step, so the gap comes only from scores that the team can still close. Flutter's lowest score (M3) is missing work, not a limit: PKCE and the `state` check are added at MVP. Compose's lowest score (M6) is a lasting cost for a single mobile developer new to Android. We chose the cost we can remove.

Accepted costs:
- PKCE and `state` must be added to the OAuth flow (custom schemes can be claimed by other apps).
- iOS stays a bonus: possible later from the same code, not planned for the MVP.
- Not native: accessibility and deep links go through Flutter and its plugins; TalkBack checked on every screen.
- Heavy tooling: Flutter SDK ~2 GB plus Gradle caches, also in the Docker image that builds the APK.
- Separate codebase from the web: duplicated presentation logic; mitigated by keeping all rules server-side and generating both API clients from the same OpenAPI file.

See ADRs [0004](../adr/0004-mobile-client.md) and [0005](../adr/0005-web-client.md).
