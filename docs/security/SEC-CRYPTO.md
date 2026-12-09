# SEC-CRYPTO: encryption of third-party tokens at rest

> 🇫🇷 [SEC-CRYPTO.fr.md](SEC-CRYPTO.fr.md)

Evidence for the SEC-CRYPTO feature ([additional-features.md](../plan/additional-features.md)). The design and its rejected alternatives are in [ADR-0014](../adr/0014-token-encryption.md). This is version 1 (MVP, M07b): the items marked "F07" are completed for the final product.

## What is encrypted, and how

| | |
|---|---|
| Data | OAuth access and refresh tokens of each subscription (`tokens.access_token_ciphertext`, `tokens.refresh_token_ciphertext`) |
| Cipher | AES-256-GCM (`node:crypto`), random 12-byte IV per encryption, 16-byte authentication tag |
| Stored value | `v1:<key id>:<iv>:<ciphertext>:<tag>` (base64url) |
| Bound to | `<service>:<user id>:<access\|refresh>`, as associated data |
| Code | `server/src/oauth/aes-gcm-token-cipher.ts`, the only place that encrypts or decrypts |

## Key provisioning

The key never appears in the source, the repository or the database.

1. Generate a key: `openssl rand -base64 32`.
2. Set it in the server's `.env`, with an id of your choice:
   `TOKEN_ENCRYPTION_KEYS=k1:<the generated value>`
3. Compose must pass the variable to the `server` service, and `.env.example` must list it without a value.
4. Keep a copy of the key somewhere other than the database backups: without it, every stored token is lost and each user must reconnect each service.

Without the variable the server starts, but subscribing answers `503` and nothing is stored. A malformed value stops the server at start-up with a message that names the variable, never the key.

## Acceptance criteria and where to observe them

| Criterion | Status | Evidence |
|---|---|---|
| Show what a dump exposed **before** encryption | F07 | Before/after `pg_dump` extract to add here |
| Tokens encrypted with an authenticated cipher; the evaluator reads ciphertext | ✅ | `psql` query below; tests in `aes-gcm-token-cipher.spec.ts` |
| Key outside source, repository and database; provisioning documented | ✅ | Section above; the key is only read from `TOKEN_ENCRYPTION_KEYS` |
| No token, clear or encrypted, in the logs | 🟡 | Test "writes no token, clear or encrypted, to the logs of a subscription" in `subscriptions.spec.ts`. Full AREA run to check in F07 |
| Key rotation documented (key id stored with each ciphertext) | 🟡 | Procedure below; test "rotates: the first key encrypts, older keys still decrypt". Re-encryption script in F07 |
| One altered byte → token rejected | ✅ | Tests "rejects the value when any single character is altered" and "rejects one flipped bit in the ciphertext or in the tag" |

### Reading the ciphertext

After subscribing to a service:

```bash
docker compose exec db psql -U area -d area -c \
  "SELECT s.service, left(t.access_token_ciphertext, 40) AS stored FROM tokens t JOIN subscriptions s ON s.id = t.subscription_id;"
```

Every `stored` value starts with `v1:<key id>:` and contains no readable token.

### Tamper test by hand

```bash
docker compose exec db psql -U area -d area -c \
  "UPDATE tokens SET access_token_ciphertext = access_token_ciphertext || 'A';"
```

The next node that needs this token fails its step with "The stored token cannot be decrypted." The user reconnects the service to repair the subscription.

### Running the automated checks

```bash
cd server && npm ci && npx vitest run src/oauth
```

## Key rotation

1. Generate a new key and put it **first** in the list, keeping the old one:
   `TOKEN_ENCRYPTION_KEYS=k2:<new>,k1:<old>`
2. Restart the server. New tokens are stored as `v1:k2:…`; tokens stored as `v1:k1:…` still decrypt.
3. Re-encrypt the remaining rows (script planned in F07), or wait until each user has reconnected.
4. Check that no row uses the old key, then remove it from the list:
   `SELECT count(*) FROM tokens WHERE access_token_ciphertext LIKE 'v1:k1:%' OR refresh_token_ciphertext LIKE 'v1:k1:%';`

## Known limits

- Whoever controls the running server or reads its environment has the key (ADR-0014).
- Unsubscribing deletes our copy of the tokens; it does not revoke them at the provider.
