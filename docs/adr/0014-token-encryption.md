# 0014. OAuth token storage and encryption

- **Status**: Proposed
- **Date**: 2026-12-09
- **Why this deserves a record**: third-party tokens let the server act on our users' GitHub, Gmail and Discord accounts; how they are stored decides what a leaked database dump or backup exposes, and the stored format cannot change later without re-encrypting every row.

## Context
The server keeps one OAuth access token (and sometimes a refresh token) per subscription, in the `tokens` table (ADR-0003, M04). The hook scheduler and the engine use them in the background, so they must be readable by the server without the user being present: hashing is not an option, and "don't store them" is not either.

What must hold, from SEC-CRYPTO ([additional-features.md](../plan/additional-features.md)) and the role rules:
- tokens are encrypted at rest with an **authenticated** cipher: an evaluator reading the table sees ciphertext, and one altered byte makes the token unusable;
- the key is outside the source code, the repository and the database, and its provisioning is documented;
- a **key id** is stored with each ciphertext, so a key can be rotated;
- no token, clear or encrypted, appears in the logs.

Constraints for this project:
- The schema already exists: `access_token_ciphertext` and `refresh_token_ciphertext` are two `text` columns, with no column for a key id. A schema change is a contract change (migration, review by every owner).
- Self-hosted, one Compose stack, no cloud service (ADR-0006). Secrets live in a `.env` file on the server; `.env.example` is the reference (SYS-SECRETS).
- A fresh clone must start with `docker compose up` (SYS-SECRETS).
- Four students, MVP on 14/12: the solution must be small enough to review and to explain at the defense.
- Blocks M07b (#64), then the MVP services (#73, #74), which read the tokens.

What we protect against: someone who reads the database without controlling the server (a dump or backup that leaks, an SQL injection, read access to the PostgreSQL volume), and someone who can write to the database and swaps rows. What this does **not** protect against: someone who controls the running server or reads its environment has the key.

Evidence: checked on 2026-12-09 with `node:crypto` (Node 22, AES-256-GCM, 12-byte random IV, 16-byte tag). A token decrypts back to itself; it is rejected with one bit flipped in the ciphertext, one bit flipped in the tag, another key, or other associated data (the same ciphertext presented for another user). The ciphertext is as long as the token; the IV and the tag add 28 bytes.

## Alternatives considered
- **PostgreSQL `pgcrypto`** (`pgp_sym_encrypt`): no code to write on the server. Rejected for this project: the key travels to the database inside each query, so it can reach the PostgreSQL logs and the database server sees every token in clear, which breaks "key outside the database". It offers no AES-GCM and no associated data, and the key id would be ours to add anyway.
- **A key-management service** (HashiCorp Vault transit engine, a cloud KMS): the key never reaches the server process, rotation and audit are built in. Rejected for this project: a cloud KMS contradicts ADR-0006, and Vault is one more service to run, unseal, back up and explain, for a team of four with five days left. Moving to it later only replaces where the key comes from.
- **libsodium** (`libsodium-wrappers` or `sodium-native`, XChaCha20-Poly1305): a misuse-resistant API and a longer nonce. Rejected for this project: it adds a dependency (native build or WebAssembly) for something `node:crypto` already provides, and SEC-CRYPTO names AES-256-GCM.
- **Disk or volume encryption only** (LUKS on the Fedora server): transparent. Rejected as the answer: a `pg_dump`, a backup copied off the machine or an SQL injection still return clear tokens. It can be added on top.
- **AES-256-CBC with a separate HMAC**: also authenticated when done right. Rejected: two keys and an order of operations to get right by hand, where GCM gives both in one call.
- **A `key_id` column** next to each ciphertext column: explicit and queryable. Rejected for the MVP: it needs a migration of a shared table, and a prefix in the stored value gives the same information.

## Decision
**Tokens are encrypted by the server with AES-256-GCM from `node:crypto`, with keys read from the environment, and stored as a versioned text value that carries the key id.**

- **Cipher**: AES-256-GCM, a new random 12-byte IV for every encryption, 16-byte authentication tag. No new dependency.
- **Stored format**, in the existing `text` columns:
  `v1:<key id>:<iv>:<ciphertext>:<tag>`, the last three in base64url. `v1` lets the format change later; a value that does not parse is rejected.
- **Associated data**: each ciphertext is bound to its owner and its role with `<service>:<user id>:<access|refresh>`. A ciphertext copied to another user's row, or from the refresh column to the access column, fails to decrypt.
- **Keys**: one environment variable, `TOKEN_ENCRYPTION_KEYS`, a comma-separated list of `<key id>:<32 random bytes in base64>`. The **first** entry encrypts; every entry can decrypt. A key is generated with `openssl rand -base64 32`. Key ids match `^[a-z0-9_-]{1,16}$`.
- **Provisioning**: the variable is set in the server's `.env` (ADR-0006), listed without a value in `.env.example`, and passed to the `server` service by Compose. It is never committed, never stored in the database, never logged.
- **No key, no token**: without `TOKEN_ENCRYPTION_KEYS` the server still starts (fresh clone), but subscribing answers `503` and nothing is stored. There is no fallback to clear text. A variable that is set but malformed (bad base64, wrong length, duplicate id) stops the server at start-up.
- **Rotation**: add the new key at the front of the list and restart: new tokens use it, old ones still decrypt. Re-encrypt the remaining rows (script planned in F07), then remove the old key.
- **One place**: only the OAuth module encrypts and decrypts (`TokenCipher`). Nodes ask it for a token; they never read the `tokens` table.
- **Failures**: a token that does not decrypt (altered, unknown key id, wrong owner) is treated as a broken subscription: the node fails its step and the user reconnects the service. Error messages and logs name the subscription, never the value.
- **Refresh tokens** are encrypted the same way.

## Consequences
- ➕ A leaked dump or backup contains no usable token, and the evaluator can read the ciphertext with `psql` (SEC-CRYPTO).
- ➕ No new dependency, no new service, no schema change: about a hundred lines to review, using an API that ships with Node.
- ➕ Tampering and row swapping are detected, not just hidden: the tag covers the ciphertext and the owner.
- ➕ Rotation is possible from day one because the key id is in every value.
- ➖ **Losing the key loses every subscription**: the ciphertexts cannot be recovered and every user must reconnect each service. Accepted; the key is backed up separately from the database.
- ➖ The key sits in the environment of the server process and in a `.env` file on the same machine as the database: whoever takes over the server gets both. Accepted for a self-hosted student project; a KMS or Vault would be the next step and only changes where the key is read.
- ➖ The database cannot search or compare token values. Accepted: nothing needs it.
- ➖ The key id is hidden inside a text value instead of a column: counting rows per key during a rotation needs a `LIKE 'v1:<id>:%'`. Accepted to avoid a schema change before the MVP.
- ➖ GCM is unsafe if an IV is ever reused with the same key. Accepted: IVs are random and the number of tokens is tiny compared with the limit (2³² encryptions per key).
- ➖ Rotation is a manual, documented procedure, not an automated one, until F07.
