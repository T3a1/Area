# AREA

> 🇫🇷 Version française : [README.fr.md](README.fr.md)

AREA is an automation platform inspired by IFTTT and Zapier. Users connect the services they already use (mail, code hosting, chat, calendar…) and build **workflows**: when an **Action** happens in one service, the platform runs one or more **REActions** in other services, optionally through a condition.

The product is made of three parts that only communicate through a documented HTTP API (OpenAPI):

| Part | Role |
|---|---|
| `server/` | Application server: accounts, services, hooks, workflow engine, OpenAPI description |
| `web/` | Web client: account, service subscriptions, **workflow builder**, monitoring |
| `mobile/` | Android client: account, service subscriptions, workflow list, enable/disable, run history |

> Status: **Milestone 2 (MVP)** in progress; the Plan phase is done. Stack: **NestJS** (server), **PostgreSQL** (persistence), **React** (web), **React Native with Expo** (Android); see [`docs/adr/`](docs/adr/README.md) and the [architecture overview](docs/architecture.md). See [Getting started](#getting-started) to run the stack.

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
| `docs/plan/` | Milestone 1 deliverables: technology selection, additional features, architecture questions, project management |
| `docs/architecture.md` | Technical documentation: the parts, how they talk, why |
| `docs/adr/` | Architecture Decision Records |
| `planning/` | Work breakdown structure (WBS), schedule, critical path |
| `spikes/` | Exploratory code (proofs of concept) used as evidence for technology choices |
| `WORKFLOW.md`, `CLAUDE.md`, `docs/roles/`, `.claude/` | How the team and each member's Claude assistant work together through GitHub |

Every document exists in English (`*.md`) and French (`*.fr.md`). English is the reference version.

## Getting started

Requirements: Docker Engine with the Compose plugin.

```bash
docker compose up --build
```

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
| Mails sent by the server (Mailpit) | <http://localhost:8025> |

The first build downloads the Android SDK and takes several minutes; later builds reuse the Docker cache. Docker needs about 6 GB of memory for this build (Docker Desktop: Settings > Resources > Memory). To start without the APK: `docker compose up --build db server`.

The database is not published on the host. Default credentials (`area`/`area`) are for local development only: set `POSTGRES_DB`, `POSTGRES_USER` and `POSTGRES_PASSWORD` in a `.env` file to override them (start from `.env.example`, which lists every variable). The `MAIL_*` variables point the server to another SMTP server than Mailpit. `docker compose down -v` also deletes the database and APK volumes.

To work on a part without Docker, see its folder:

| Folder | Commands |
|---|---|
| `server/` | `npm ci`, `npm run start:dev`, `npm test`, `npm run test:e2e` |
| `web/` | `npm ci`, `npm run dev`, `npm run build` |
| `mobile/` | `npm ci`, `npm run android`, `npm run typecheck` |
