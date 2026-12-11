# 0016. Local authentication: password hashing, confirmation mail, session

- **Status**: Proposed
- **Date**: 2026-12-11
- **Why this deserves a record**: every endpoint, the web client and the mobile client depend on how a user proves who they are; the password hash format and the session type are stored data and a public contract (OpenAPI), so changing them later means migrating accounts and breaking both clients.

## Context
Issues #60 (register + mail confirmation), #61 (login + sessions) and #62 (Google OIDC) build the user system, which does not exist yet: no `server/src/auth/`, and `/workflows` answers 401 for everyone because nothing sets `request.user` (contract written in #61). ADR-0002 fixes NestJS and `class-validator`; ADR-0007 fixes TypeORM; no ADR covers passwords, mail or sessions.

What must hold:
- passwords are never stored in clear, only as a slow salted hash (SEC rules in `docs/roles/auth-infra.md`: never log a secret);
- a user must confirm their address by mail before logging in (#60, #61);
- logging out revokes the session on the server (#61: "revoked on logout");
- the **same** session works for the web client (browser) and the Android client (Expo), and for the Google login of #62, which must end in the same kind of session;
- the endpoints are described in OpenAPI (ADR-0009 generates the clients);
- `docker compose up` on a fresh clone must work, including a mailbox to read confirmation mails (no real SMTP account in the repository).

Constraints: four students, MVP on 14/12, final on 18/01; the server image is `node:24-alpine`; any new library needs a record.

Evidence (checked on 2026-12-11): `node:crypto` in Node 24 provides `crypto.argon2()`; one hash with Argon2id (19 MiB, 2 passes, 1 lane, 32-byte tag) takes about 20 ms on the development machine. Current versions: `argon2` 0.45.2 (MIT, native build), `@node-rs/argon2` 2.2.2 (MIT, prebuilt binaries), `bcryptjs` 3.0.3 (BSD-3-Clause, pure JS), `bcrypt` 6.0.0 (MIT, native build), `nodemailer` 10.6.6 (MIT-0, no runtime dependency).

## Alternatives considered
**Password hashing**
- **`argon2` / `@node-rs/argon2`**: same algorithm. Rejected for this project: a dependency (native build or binary) for what `node:crypto` already does.
- **bcrypt (`bcrypt`, `bcryptjs`)**: widely known. Rejected: Argon2id is the current OWASP first choice, bcrypt truncates passwords at 72 bytes, and it needs a dependency too.
- **scrypt from `node:crypto`**: no dependency and available on older Node. Kept as the fallback if `crypto.argon2` turns out unusable in our image.

**Confirmation mail**
- **Calling the SMTP protocol by hand**: no dependency, rejected: TLS, auth and encoding are not worth reviewing in a student project.
- **A transactional mail API (SendGrid, Resend…)**: rejected: managed hosting, an account and a secret for a project that must run locally (CLAUDE.md, ADR-0006).
- **Our own Gmail service (M13b)**: rejected: it sends from a *user's* subscription, which does not exist before the user does.

**Confirmation link**
- **A signed stateless token (JWT)**: no table. Rejected: "reused link refused" needs state anyway, and a signing key is one more secret.

**Session**
- **JWT access token without server state**: no lookup. Rejected: logout cannot revoke it before expiry, which #61 requires; refresh tokens bring back the state.
- **Cookie session** (`express-session` or similar): standard for browsers. Rejected: the Android client has no cookie jar to rely on, it needs CSRF protection, and the web client may be served from another origin than the API.
- **Passport.js strategies**: rejected for the MVP: an abstraction layer and a dependency for one `Authorization` header check; a Nest guard is about 30 lines.

## Decision
**Argon2id from `node:crypto`, `nodemailer` over SMTP with a Mailpit container in development, hashed single-use confirmation tokens, and opaque bearer sessions stored hashed in PostgreSQL.**

- **Password hash**: `crypto.argon2('argon2id', …)`, 16-byte random salt, 19 MiB memory, 2 passes, 1 lane, 32-byte tag (OWASP minimum profile). Stored in `users.password_hash` as a PHC string (`$argon2id$v=19$m=19456,t=2,p=1$<salt>$<hash>`), so the parameters can change later and old hashes still verify. Comparison with `timingSafeEqual`. Minimum password length 12, maximum 128. Login with an unknown email runs a dummy hash so the response time does not reveal accounts.
- **Email**: stored lower-cased (already enforced by the schema).
- **Register**: `POST /auth/register` answers `202` with the same body whether the address is new or already taken, so it does not reveal who has an account. For an existing confirmed address nothing is sent.
- **Confirmation token**: 32 random bytes, base64url, sent in the mail as a link to the web client. Only its SHA-256 is stored. It expires after 24 hours and is deleted when used. `POST /auth/confirm` with `{ token }` sets `email_verified_at`; an unknown, expired or used token gets the same `400` answer. It is a `POST` (not a link that changes data on `GET`) so a mail scanner that opens links cannot activate or burn it.
- **Mailer**: `nodemailer` (new dependency), SMTP settings in `MAIL_HOST`, `MAIL_PORT`, `MAIL_FROM` (and `MAIL_USER` / `MAIL_PASSWORD` for a real server), listed without secret values in `.env.example`. In Compose, a **Mailpit** container catches mail in development (web UI to read it). Without `MAIL_HOST` the server starts and register answers `503`.
- **Session**: `POST /auth/login` refuses a wrong email or password with one `401`; "not confirmed" (`403`) is only answered after a correct password. It returns `{ token, expiresAt }`: 32 random bytes, base64url. Only the SHA-256 is stored in a `sessions` table (`id`, `user_id`, `token_hash`, `created_at`, `expires_at`). Lifetime 7 days, fixed (no sliding renewal for the MVP).
- **Use**: clients send `Authorization: Bearer <token>`. A global Nest guard looks the hash up, rejects missing, unknown or expired sessions with `401`, and sets `request.user = { id }`; a `@Public()` decorator opens register, confirm, login, the OAuth callbacks that need it, `/health` and the OpenAPI document. `@CurrentUser()` moves to `server/src/auth/` and `workflows/current-user.ts` re-exports it (as agreed in #61). `POST /auth/logout` deletes the row.
- **Google login (#62)** creates the same `sessions` row, so the rest of the server does not care how the user signed in.
- **Schema**: two new tables, `email_confirmations` (`token_hash`, `user_id`, `expires_at`) and `sessions`. This is a contract change: a migration in `server/src/database/migrations/` requested from its owners with `/ask` (label `contract`) before the code that uses it.
- **Never logged**: passwords, hashes, confirmation tokens and session tokens, in clear or hashed.

## Consequences
- ➕ A leaked dump contains neither passwords usable elsewhere nor valid session tokens, since only hashes are stored.
- ➕ One session mechanism for web, Android and Google login; the generated clients only need a bearer header.
- ➕ Logout and "revoke all sessions" are real, because the server decides.
- ➕ One new dependency (`nodemailer`) and one new container (Mailpit, development only); hashing uses what Node ships.
- ➖ **`crypto.argon2` is recent** and requires Node ≥ 24.7: the image and CI must stay on a Node 24 that has it. Checked on 2026-12-11: it works on Node 26.7 locally; Node's v24.8 documentation marks it experimental (stability 1), and its status in later releases was not confirmed; it was not run inside `node:24-alpine` (Docker was not running). The first #60 PR must run it in the real image. Accepted; scrypt is the fallback and the PHC prefix makes a later switch possible.
- ➖ Every authenticated request costs a database lookup. Accepted: one indexed query, tiny next to the rest of the work.
- ➖ A bearer token kept by the web client (local storage or memory) can be read by injected script (XSS), which an `HttpOnly` cookie would prevent. Accepted to keep one mechanism for both clients; the web client must not render untrusted HTML.
- ➖ No rate limiting, no password reset and no account deletion in the MVP, so a password can be guessed online. Accepted for 14/12; a throttling guard is planned as a follow-up, listed in the issue before the defense.
- ➖ The migration and the Compose change belong to other owners, so #60 waits for them.
