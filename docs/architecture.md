# Architecture

> 🇫🇷 [architecture.fr.md](architecture.fr.md) · Status: **v1 (2026-12-14)**, describes `main` at the MVP defense (Milestone 2).

AREA runs a workflow when an **Action** happens in one service: it checks an optional condition, then runs one or more **REActions** in other services. This page explains the parts of the product, how they talk to each other, and why they are built this way. Each choice links to its Architecture Decision Record (ADR), which holds the alternatives and the evidence. Authentication, OAuth and secrets have [their own section](#authentication-oauth-and-secrets).

## The parts

```
 Browser                Android phone
    │                         │
    │ :8081                   │ HTTP, server address set in the app
    ▼                         │
 ┌────────────┐               │
 │ client_web │ Caddy: web app, /client.apk,
 │            │ /api/* and /about.json → server
 └─────┬──────┘               │
       │                      │
       ▼                      ▼
 ┌──────────────────────────────────┐      ┌─────────┐
 │ server  (NestJS, :8080)          │─SMTP→│ mailpit │ :8025
 │ REST API + OpenAPI, about.json,  │      └─────────┘
 │ workflow engine, hook scheduler  │
 └─────┬────────────────────┬───────┘
       │ SQL                │ HTTPS
       ▼                    ▼
 ┌────────────┐     GitHub, Gmail, Discord, Google sign-in
 │ db         │
 │ PostgreSQL │     client_mobile: builds the APK into the `apk` volume, then exits
 └────────────┘
```

| Part | Folder | Technology | Role |
|---|---|---|---|
| Application server | `server/` | NestJS, TypeScript ([ADR-0002](adr/0002-backend-framework.md)) | Accounts, service subscriptions, workflows, engine, hooks, OpenAPI description, `about.json` |
| Database | (Compose service `db`) | PostgreSQL 18 ([ADR-0003](adr/0003-persistence.md)), TypeORM migrations ([ADR-0007](adr/0007-orm-and-job-scheduling.md)) | Only store of state, including the job queue |
| Web client | `web/` | React + Vite ([ADR-0005](adr/0005-web-client.md)), TanStack Router ([ADR-0013](adr/0013-web-router.md)) | Account, services, workflow builder, run history |
| Android client | `mobile/` | React Native with Expo ([ADR-0004](adr/0004-mobile-client.md)) | Account, services, workflow list, enable/disable |
| Mail catcher | (Compose service `mailpit`) | Mailpit | Receives the confirmation mails in development |

The whole product starts with `docker compose up --build` on one machine; there is no managed hosting ([ADR-0006](adr/0006-self-hosted-deployment.md)). The `client_web` container serves the APK that `client_mobile` built, at `/client.apk`.

## How the parts talk

**Through one documented HTTP API, and nothing else.** The clients never read the database and never call a third-party service themselves.

- **OpenAPI is the contract.** The server serves its description at `/openapi.json` and Swagger UI at `/docs`. A contract test in CI fails when the served description and `server/src/openapi/openapi.json` drift apart. Both clients generate their typed client from that file ([ADR-0009](adr/0009-openapi-client-generator.md)), so a breaking change shows up as a type error in the client, not at runtime. The contract only changes through a `contract` issue (see `WORKFLOW.md`).
- **`about.json` is the catalogue.** It is built at start-up from the node registry: each service with its name, icon and color, and each Action and REAction with the schema of its parameters and of its output ([ADR-0011](adr/0011-node-schema-format.md)). The clients build their forms and their key-path picker from it, so adding a node on the server needs no client release.
- **Sessions are bearer tokens.** A client sends `Authorization: Bearer <token>` on each call; the server stores only a hash of the token. No cookie is used, which is why the server allows every origin (CORS): the web client can point to another server from its login page, like the mobile app ([ADR-0016](adr/0016-local-auth.md)).
- **OAuth goes through the server.** To connect a service, a client calls `POST /subscriptions/{service}`, then opens the provider address it returns in a browser (Custom Tabs on Android). The provider redirects back to the server (`/oauth/callback/{service}`), which stores the tokens encrypted with AES-256-GCM ([ADR-0014](adr/0014-token-encryption.md)), then sends the browser back to the client. Google sign-in works the same way ([ADR-0018](adr/0018-google-sign-in.md)). The clients never see a provider token.

## Inside the server

Each NestJS module has one job.

| Module | Job |
|---|---|
| `auth` | Register, confirm the email, log in, sessions, Google sign-in, `GET /me` |
| `oauth` | Connect and disconnect a service, encrypted token storage, token refresh |
| `nodes` | The node interface and the registry. `nodes.list.ts` is the only list of nodes; each service lives in `nodes/services/<service>/` |
| `about` | `about.json`, built from the registry |
| `workflows` | Workflow CRUD and save-time validation |
| `engine` | Runs one workflow for one event and records the run |
| `hooks` | The scheduler: polls the Actions and starts the runs |
| `health`, `openapi` | `GET /health`, the OpenAPI description and Swagger UI |

**Extension point.** The engine and the scheduler only know the node interface (`poll` for an Action, `execute` for a REAction) and the registry; they never import a service. Adding a node is one class and one line in `nodes.list.ts` (`server/src/nodes/README.md`).

### Workflow format

One JSON document per workflow, stored in a `jsonb` column: one trigger, at most one condition, and two ordered lists of reactions, `then` and `else`. A step reads the output of earlier steps through key paths such as `{{ trigger.title }}`, resolved by the server without a template library ([ADR-0008](adr/0008-workflow-format.md)). Validation happens when the workflow is saved: unknown node, parameters that do not match the schema, a key path to a field the step does not output. A workflow that was saved can therefore run.

### From an event to a run

```
 every 10 s, on each server instance
   1. claim due hooks     UPDATE … FOR UPDATE SKIP LOCKED, with a lease (60 s)
   2. poll the Action     action.poll(params, cursor) → new events + next cursor
   3. store the events    INSERT … ON CONFLICT (hook_id, external_event_id) DO NOTHING
                          + save the cursor, in one transaction
   4. run each pending    engine: condition → then | else, reactions in order,
      event, oldest first key paths resolved, one run record with its steps
```

- **One hook per enabled workflow**, created by the scheduler itself, so a workflow inserted any way is polled.
- **Deduplication is a database constraint**: `UNIQUE (hook_id, external_event_id)` on `events`. An event returned twice, by a retry or by two instances, is stored once and runs once ([ADR-0015](adr/0015-hook-polling-and-deduplication.md)).
- **The cursor and the events are saved together.** If the server stops between two steps, the next poll starts from the last saved cursor and the constraint absorbs the repeats.
- **The queue is PostgreSQL.** `SKIP LOCKED` lets several server instances share the hooks without a broker (Redis, RabbitMQ) to run and back up ([ADR-0007](adr/0007-orm-and-job-scheduling.md)). The interval, lease and batch size are set by `HOOK_POLL_INTERVAL_MS`, `HOOK_LEASE_MS` and `HOOK_BATCH_SIZE`.
- **A failed step stops the run.** The run is recorded as `failed` with the step's error. When the cause is an expired or revoked service connection, the run records which service to reconnect, so the clients can say so. Retries with backoff and a dead-letter store are planned for the final product (ENG-RETRY, F05–F06).

### Data

Every primary key except `email_confirmations` is a UUIDv7. Deleting a user deletes everything that depends on it (`ON DELETE CASCADE`); deleting an event only clears `runs.event_id` (`ON DELETE SET NULL`). Only the main columns are shown; the timestamps `created_at`, `updated_at` and `received_at` are left out.

```mermaid
erDiagram
    users ||--o{ sessions : "signs in with"
    users ||--o{ email_confirmations : "confirms with"
    users ||--o{ identities : "signs in with"
    users ||--o{ subscriptions : "connects"
    subscriptions ||--|| tokens : "holds"
    users ||--o{ workflows : "owns"
    workflows ||--o| hooks : "polled by"
    hooks ||--o{ events : "receives"
    workflows ||--o{ runs : "records"
    events |o--o| runs : "starts"

    users {
        uuid id PK
        text email UK "lower case"
        text password_hash "null for Google-only accounts"
        timestamptz email_verified_at
    }
    sessions {
        uuid id PK
        uuid user_id FK
        bytea token_hash UK "SHA-256 of the bearer token"
        timestamptz expires_at
    }
    email_confirmations {
        bytea token_hash PK
        uuid user_id FK
        timestamptz expires_at
    }
    identities {
        uuid id PK
        uuid user_id FK
        text provider UK "with provider_user_id"
        text provider_user_id UK
    }
    subscriptions {
        uuid id PK
        uuid user_id FK "unique with service"
        text service
    }
    tokens {
        uuid id PK
        uuid subscription_id FK, UK
        text access_token_ciphertext "AES-256-GCM"
        text refresh_token_ciphertext
        timestamptz expires_at
        text_array scopes
    }
    workflows {
        uuid id PK
        uuid user_id FK
        text name
        boolean enabled
        jsonb definition "format of ADR-0008"
    }
    hooks {
        uuid id PK
        uuid workflow_id FK, UK
        jsonb cursor
        timestamptz next_poll_at
        timestamptz lease_until
        text last_error
    }
    events {
        uuid id PK
        uuid hook_id FK "unique with external_event_id"
        text external_event_id "deduplication key"
        jsonb payload
        text status "pending, processing, done, failed"
        int attempts
    }
    runs {
        uuid id PK
        uuid workflow_id FK
        uuid event_id FK, UK "set to null if the event is deleted"
        text status "running, succeeded, failed"
        text branch "then or else"
        jsonb steps
        text error
        text needs_reconnect "service to reconnect"
        timestamptz started_at
        timestamptz finished_at
    }
```

| Table | Holds |
|---|---|
| `users`, `identities`, `sessions`, `email_confirmations` | Accounts, external sign-in identities, session token hashes, pending confirmations |
| `subscriptions`, `tokens` | One connection per user and service; its OAuth tokens, encrypted |
| `workflows` | Owner, name, `enabled`, the definition (`jsonb`) |
| `hooks` | One per workflow: cursor, next poll, lease, last error |
| `events` | Events received from Actions, deduplicated, with their processing status |
| `runs` | One per execution: status, steps (`jsonb`), error, service to reconnect, timestamps |

The schema only changes through TypeORM migrations in `server/src/database/migrations/`, applied when the server starts (part of the shared contracts, see `WORKFLOW.md`). UUIDv7 keys sort by creation time.

## Authentication, OAuth and secrets

Two different things use the word "connect". **Signing in** says who the user of AREA is. **Subscribing to a service** lets AREA act on that user's GitHub or Gmail account. They have separate routes, tables and lifetimes. The code is in `server/src/auth/` and `server/src/oauth/`.

### Accounts and sessions ([ADR-0016](adr/0016-local-auth.md))

| Route | What it does |
|---|---|
| `POST /auth/register` | Creates the account and mails a confirmation link. Answers `202` for a new and for an already used address |
| `POST /auth/confirm` | Activates the account. The token works once, for 24 h |
| `POST /auth/login` | Returns `{ token, expiresAt }`, valid 7 days. `401` for a wrong email or password, `403` only after a correct password on an unconfirmed address |
| `POST /auth/logout` | Deletes the current session |
| `GET /me` | The signed-in account |

- **Passwords** are hashed with Argon2id from `node:crypto` (19 MiB, 2 passes, 1 lane) and stored as a PHC string, so the parameters can change later. They are 12 to 128 characters long. Login with an unknown email still verifies a dummy hash, so the response time does not reveal who has an account.
- **Tokens** (session and confirmation) are 32 random bytes. The database only stores their SHA-256.
- **Every route needs a session** unless it is opened on purpose: a global guard reads `Authorization: Bearer <token>`. Public routes carry `@Public()` or are listed in `server/src/auth/public.ts` (`/health`, `about.json`, the OpenAPI pages, the OAuth callbacks).
- **Mail** goes through SMTP (`MAIL_*`); in Compose it is caught by Mailpit. Without `MAIL_HOST`, registration answers `503`.

### Google sign-in ([ADR-0018](adr/0018-google-sign-in.md))

The server is the only Google client: the web and Android apps hold no Google secret.

```
 client ── GET /auth/google (redirect_uri, state, PKCE challenge) ──▶ server ──▶ Google
 client ◀── redirect_uri?code=…&state=… ── server ◀── /auth/google/callback ── Google
 client ── POST /auth/google/session (code, codeVerifier) ──▶ { token, expiresAt }
```

- `redirect_uri` must be in an allow list (`AUTH_RETURN_URLS`).
- The `state` sent to Google is signed and expires after 10 minutes; the ID token must carry the matching `nonce`, issuer, audience and expiry.
- The one-time code works once, for 60 seconds, and only with the PKCE verifier. The session token never appears in a URL.
- An existing account with the same address is linked only when Google hosts the mailbox (Gmail or Workspace). If that account was never confirmed, its password is removed.
- The result is the same session as a password login.

### Service subscriptions (OAuth2)

| Service | How AREA gets access | Scope |
|---|---|---|
| GitHub | OAuth2, per user | `public_repo` |
| Gmail | OAuth2, per user, with a refresh token (same Google client as sign-in) | `gmail.send` |
| Discord | One bot token for the server (`DISCORD_BOT_TOKEN`), no user subscription | set on the bot |
| Timer | None | — |

`POST /subscriptions/{service}` returns the provider address to open. The provider redirects to `/oauth/callback/{service}`, where the server checks the signed `state` (user, service, return address, 10 minutes), exchanges the code and stores the tokens. `GET /subscriptions` lists the connections; `DELETE /subscriptions/{service}` deletes them and their tokens.

A node never reads the `tokens` table: it asks `SubscriptionsService.accessToken(userId, service)`. A token that expires within a minute is refreshed first. When only reconnecting can help (no subscription, no refresh token, `invalid_grant`), the run records the service to reconnect.

A new OAuth2 service is one entry in `server/src/oauth/oauth-providers.ts` plus its client ID and secret in the environment.

### Token encryption ([ADR-0014](adr/0014-token-encryption.md), [SEC-CRYPTO](security/SEC-CRYPTO.md))

Access and refresh tokens are encrypted with **AES-256-GCM**, with a new random IV each time, and stored as `v1:<key id>:<iv>:<ciphertext>:<tag>`. The associated data `<service>:<user id>:<access|refresh>` binds a ciphertext to its row: copied to another user or column, it does not decrypt.

The keys come from `TOKEN_ENCRYPTION_KEYS`. The first one encrypts, all of them decrypt, so a key is rotated by adding a new one in front (existing rows are not re-encrypted automatically). Without a key the server starts but subscribing answers `503`; a malformed value stops it at start-up. **Losing the key means every user has to reconnect their services.**

### Secrets

Secrets come from environment variables, read from a `.env` file that is never committed. [`.env.example`](../.env.example) documents them; `docker-compose.yml` passes them to the server.

| Variable | Protects |
|---|---|
| `POSTGRES_PASSWORD` | The database (the default is for local development only) |
| `MAIL_USER`, `MAIL_PASSWORD` | A real SMTP server |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Google sign-in and Gmail |
| `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET` | GitHub subscriptions |
| `DISCORD_BOT_TOKEN` | The Discord bot (not yet listed in `.env.example`) |
| `OAUTH_STATE_SECRET` | The signature of `state`; random at each start when empty |
| `TOKEN_ENCRYPTION_KEYS` | The stored OAuth tokens |

### Limits of the MVP

- No rate limit on login, no password reset, no account deletion.
- The one-time Google codes are kept in memory: one server process only, and a restart loses pending sign-ins.
- Disconnecting a service deletes our tokens but does not revoke them at the provider.
- No automatic secret scan in CI yet (#58).

## Clients

- **Web** (`web/`): React, Vite, TanStack Router, Tailwind on the Blocs design tokens ([ADR-0023](adr/0023-web-styling-tailwind.md), Proposed), i18n in English and French, Playwright end-to-end tests with axe. Workflows are built in three steps: trigger, condition, reactions.
- **Android** (`mobile/`): React Native with Expo, release APK built in Docker without EAS ([ADR-0006](adr/0006-self-hosted-deployment.md)), Expo Router ([ADR-0017](adr/0017-mobile-navigation.md)), Jest and React Native Testing Library ([ADR-0012](adr/0012-mobile-testing.md)).

Both clients only depend on the OpenAPI description and `about.json`; they share no code with the server or with each other.

## Why it is built this way

| Choice | Main reason | Record |
|---|---|---|
| TypeScript everywhere | Any member can review any pull request | [ADR-0002](adr/0002-backend-framework.md), [0004](adr/0004-mobile-client.md), [0005](adr/0005-web-client.md) |
| PostgreSQL as data store and queue | Deduplication by constraint and `SKIP LOCKED` were proven in a spike; one fewer component to run | [ADR-0003](adr/0003-persistence.md), [0007](adr/0007-orm-and-job-scheduling.md) |
| Polling with cursors, not provider webhooks | Works on a local machine with no public address; one mechanism for every service | [ADR-0015](adr/0015-hook-polling-and-deduplication.md) |
| Fixed workflow shape instead of a graph | Small engine on the critical path; still enough for an `else` branch and ≥ 4 reactions | [ADR-0008](adr/0008-workflow-format.md) |
| Generated API clients | The contract is checked by the compiler on both clients | [ADR-0009](adr/0009-openapi-client-generator.md) |
| OAuth and tokens only on the server | Provider secrets and tokens never reach a device | [ADR-0014](adr/0014-token-encryption.md), [0018](adr/0018-google-sign-in.md) |

## Known gaps (2026-12-14)

- The end-to-end MVP workflow on both clients (M27: #97, #98, #100) is not closed yet.
- [ADR-0005](adr/0005-web-client.md) still names React Flow for the builder; the web client replaced the canvas with a three-step form (#246).
- ADR-0015, 0016, 0018 and 0023 are still `Proposed`.
- The Timer Action outputs its time in UTC (ISO 8601); a condition on the local hour must account for it.
