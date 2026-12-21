# 0018. Google sign-in (OIDC) brokered by the server

- **Status**: Accepted
- **Date**: 2026-12-21
- **Why this deserves a record**: it is a public contract used by the web and Android clients, and it decides who may take over an existing account.

## Context
#62 adds "Sign in with Google" for web and Android (#89 expects `expo-auth-session`, PKCE and `state`, ADR-0004). ADR-0016 says it must end in the same `sessions` row as a password login; it does not say how. The server address is chosen by the user of the app, so a client cannot carry a Google client secret or a per-server configuration.

## Alternatives considered
- **The client talks to Google and sends the ID token to the server**: rejected: one OAuth client per platform (the Android one is tied to the signing certificate), and the server must verify token signatures against Google's keys.
- **`openid-client` or Passport**: maintained and complete. Rejected for now: one provider and one flow, and a new dependency to review.
- **Session token in the return URL**: one request less. Rejected: it would end up in browser history and could be read by another app registered for `area://`.
- **One-time codes in a database table**: needed with several server processes. Rejected for now: a migration for a value that lives 60 seconds.

## Decision
**The server is the only OIDC client; web and Android get a one-time code and trade it for a session with PKCE.**

- `GET /auth/google` takes `redirect_uri` (allow list), `state`, `code_challenge` (S256) and redirects to Google with a signed `state` and a random `nonce`.
- `GET /auth/google/callback` checks the signature and age of `state`, exchanges the code, and checks `iss`, `aud`, `exp`, `nonce` and `email_verified`. The ID token comes directly from Google over TLS, so its signature is not checked (OIDC Core 3.1.3.7). Only `fetch` and `node:crypto` are used.
- `POST /auth/google/session` takes `code` and `codeVerifier`. The code is single use, lives 60 seconds, and is kept in memory.
- Accounts: a known `sub` gives its user. Otherwise a new email creates a confirmed user without password. An existing email is linked only if Google hosts the mailbox (`@gmail.com` or a Workspace domain); if that account was never confirmed, its password is removed.

## Consequences
- ➕ One Google client and one redirect URI per server; no secret in the web or Android builds.
- ➕ No new dependency and no migration.
- ➖ We maintain the claim checks ourselves; a second provider would justify a library.
- ➖ Only one server process: a restart or a second instance loses pending codes.
- ➖ An existing account with an address Google does not host cannot use Google sign-in (`account_exists`).
- ➖ Another Android app can register `area://` and start its own sign-in; PKCE only stops it from using a code requested by our app. Verified App Links would be needed to close this.
