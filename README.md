# AREA

> 🇫🇷 Version française : [README.fr.md](README.fr.md)

AREA is an automation platform inspired by IFTTT and Zapier. Users connect the services they already use (mail, code hosting, chat, calendar…) and build **workflows**: when an **Action** happens in one service, the platform runs one or more **REActions** in other services, optionally through a condition.

The product is made of three parts that only communicate through a documented HTTP API (OpenAPI):

| Part | Role |
|---|---|
| `server/` | Application server: accounts, services, hooks, workflow engine, OpenAPI description |
| `web/` | Web client: account, service subscriptions, **workflow builder**, monitoring |
| `mobile/` | Android client: account, service subscriptions, workflow list, enable/disable, run history |

> Status: **Milestone 2 (MVP)** delivered: the whole product starts with Docker Compose and runs a workflow end to end on web and Android. Next: Milestone 3 (Final product). Stack: **NestJS** (server), **PostgreSQL** (persistence), **React** (web), **React Native with Expo** (Android); see [`docs/adr/`](docs/adr/README.md) and the [architecture overview](docs/architecture.md). See [Getting started](#getting-started) to run the stack and [Documentation](#documentation) for every document.

## Team

| Member | Main area |
|---|---|
| Romane | Web client, UI/UX, accessibility |
| Léandre | Application server, workflow engine, hooks, Docker (Compose, images, deployment) |
| Thomas | Android client |
| David | Authentication, OAuth2/OIDC, CI, secrets |

## Milestones

| Date | Event |
|---|---|
| 23/11/2026 | Project start |
| 29/11/2026 23:42 | Registration deadline for defenses |
| **01/12/2026** | Milestone 1 defense: **Plan** |
| **14/12/2026** | Milestone 2 defense: **MVP** |
| 17/01/2027 23:42 | Project end (final delivery) |
| **18/01/2027** | Milestone 3 defense: **Final product** |

## Repository map

| Path | Content |
|---|---|
| `server/` | Application server (NestJS) |
| `web/` | Web client (React + Vite) |
| `mobile/` | Android client (React Native + Expo) |
| `docs/` | Technical documentation, decisions (ADRs), plan, security, design: see [Documentation](#documentation) |
| `planning/` | Work breakdown structure (WBS), schedule, critical path, plan changes |
| `spikes/` | Exploratory code (proofs of concept) used as evidence for technology choices |
| `docker-compose.yml`, `.env.example` | The whole stack and every variable it reads |
| `.github/` | CI (lint, tests, build, secret scan), server integration tests, releases |
| `WORKFLOW.md`, `CLAUDE.md`, `docs/roles/`, `.claude/` | How the team and each member's Claude assistant work together through GitHub |

## Documentation

English is the reference version. Documents in `docs/` and `planning/` also exist in French (`*.fr.md`).

**Product and architecture**

| Document | What it is for |
|---|---|
| [docs/architecture.md](docs/architecture.md) | **Start here.** The three parts, how they talk (OpenAPI contract, OAuth through the server), inside the server (engine, hooks, nodes), authentication and secrets, why it is built this way, known gaps |
| [docs/data-and-workflows.md](docs/data-and-workflows.md) | The database schema migration by migration, then one real workflow followed from its JSON definition to a recorded run |
| [docs/plan/personas-and-use-cases.md](docs/plan/personas-and-use-cases.md) | Who AREA is for, what they automate, and why these services and features |
| [docs/plan/services-catalogue.md](docs/plan/services-catalogue.md) | Services, Actions and REActions, and the MVP scope |
| API description | Served by the server: <http://localhost:8080/openapi.json> and Swagger UI on <http://localhost:8080/docs> (committed in `server/src/openapi/openapi.json`) |

**Decisions**

| Document | What it is for |
|---|---|
| [docs/adr/README.md](docs/adr/README.md) | Index and format of the Architecture Decision Records (context, alternatives, decision, consequences) |
| [ADR-0008](docs/adr/0008-workflow-format.md) | Workflow format and engine model |
| [ADR-0015](docs/adr/0015-hook-polling-and-deduplication.md) | Hook polling and event deduplication |
| [ADR-0014](docs/adr/0014-token-encryption.md) | OAuth token storage and encryption |

**Plan and project management**

| Document | What it is for |
|---|---|
| [planning/project-wbs.md](planning/project-wbs.md) | Tasks, owners, dates, dependencies, critical path, risks, and the log of plan changes with their evidence and cost |
| [docs/plan/README.md](docs/plan/README.md) | Milestone 1 (Plan) deliverables |
| [docs/plan/tech-selection-backend.md](docs/plan/tech-selection-backend.md), [frontend](docs/plan/tech-selection-frontend.md), [persistence](docs/plan/tech-selection-persistence.md) | Technology comparisons and choices |
| [docs/plan/additional-features.md](docs/plan/additional-features.md) | The selected additional features, their owners and acceptance criteria |
| [docs/plan/architecture-questions.md](docs/plan/architecture-questions.md) | The architecture question of each member |
| [docs/plan/project-management.md](docs/plan/project-management.md) | Method (Kanban with a weekly review) and tools |
| [spikes/README.md](spikes/README.md), [spikes/DISTANCE.md](spikes/DISTANCE.md) | Spike rules and how far each spike went (one `SPIKE.md` per candidate) |
| [CHANGELOG.md](CHANGELOG.md) | Released versions |

**Security**

| Document | What it is for |
|---|---|
| [docs/security/SEC-CRYPTO.md](docs/security/SEC-CRYPTO.md) | Encryption of third-party tokens at rest: design, key provisioning, rotation, where to observe each criterion |
| [.env.example](.env.example) | Every secret and setting, with its default; secrets come from the environment only, and gitleaks scans every PR |

**Design**

| Document | What it is for |
|---|---|
| [docs/design/README.md](docs/design/README.md) | "Blocs" brand guidelines shared by web and Android: logo, colour, type, spacing, voice |
| `docs/design/components/` | One spec per component (Button, WorkflowCard, StepBar…) |
| `docs/design/mockup/` | Web and mobile mockups |

**Working on the code**

| Document | What it is for |
|---|---|
| [HOWTOCONTRIBUTE.md](HOWTOCONTRIBUTE.md) | Add an Action or a REAction (a node) in four steps, or a new service |
| [server/README.md](server/README.md) | Run the server alone |
| [server/src/nodes/README.md](server/src/nodes/README.md) | The node interface and registry |
| [server/src/auth/google/README.md](server/src/auth/google/README.md) | Set up Google sign-in |
| [web/README.md](web/README.md) | Run and test the web client, API client, tokens, languages, accessibility checks |
| [WORKFLOW.md](WORKFLOW.md) | Team process: issues, board, labels, reviews, approvals |

## Getting started

Requirements: Docker Engine with the Compose plugin.

```bash
cp .env.example .env
docker compose up --build
```

The stack starts with an empty `.env`. To connect services and run workflows, fill these values in `.env` (each one is described in [.env.example](.env.example)):

| Variable | Needed for | Without it |
|---|---|---|
| `TOKEN_ENCRYPTION_KEYS` | Storing any service connection, encrypted ([SEC-CRYPTO](docs/security/SEC-CRYPTO.md)). Generate with `openssl rand -base64 32`, set `k1:<value>` | Connecting a service answers `503` |
| `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET` | GitHub Action and REAction (OAuth app with callback `http://localhost:8080/oauth/callback/github`) | `503` on connect |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Google sign-in and the Gmail REAction ([setup](server/src/auth/google/README.md)) | `503` on Google routes |
| `DISCORD_BOT_TOKEN` | Discord REAction | Discord steps fail |

This builds and starts the whole product:

| Service | Role |
|---|---|
| `db` | PostgreSQL 18, data kept in the named volume `db-data` |
| `server` | Application server, waits for the database to be healthy |
| `mailpit` | Development mail catcher: receives the mails the server sends (account confirmation) |
| `client_mobile` | Builds the Android release APK (`expo prebuild` + Gradle `assembleRelease`, no EAS), copies it into the shared volume `apk`, then exits |
| `client_web` | Web client, served once the server is healthy and the APK is built |

| What | URL |
|---|---|
| Web client | <http://localhost:8081> |
| Android APK | <http://localhost:8081/client.apk> |
| Server through the web client | <http://localhost:8081/api/> (for example <http://localhost:8081/api/health>) and <http://localhost:8081/about.json> |
| Server | <http://localhost:8080> (health check: <http://localhost:8080/health>) |
| API description | <http://localhost:8080/openapi.json>, Swagger UI on <http://localhost:8080/docs> |
| Mails sent by the server (Mailpit) | <http://localhost:8025> |

The first build downloads the Android SDK and takes several minutes; later builds reuse the Docker cache. Docker needs about 6 GB of memory for this build (Docker Desktop: Settings > Resources > Memory). To start without the APK: `docker compose up --build db server`.

The database is not published on the host. Default credentials (`area`/`area`) are for local development only: set `POSTGRES_DB`, `POSTGRES_USER` and `POSTGRES_PASSWORD` in a `.env` file to override them (start from `.env.example`, which lists every variable). The `MAIL_*` variables point the server to another SMTP server than Mailpit. `docker compose down -v` also deletes the database and APK volumes.

To work on a part without Docker, see its folder:

| Folder | Commands |
|---|---|
| `server/` | `npm ci`, `npm run start:dev`, `npm run lint`, `npm test` (unit and OpenAPI contract), `npm run test:e2e` (integration, needs PostgreSQL in `DATABASE_URL`) |
| `web/` | `npm ci`, `npm run dev`, `npm run lint`, `npm test` (unit), `npm run test:e2e` (Playwright + axe), `npm run build` |
| `mobile/` | `npm ci`, `npm run android`, `npm run typecheck`, `npm test` (Jest) |
