# Additional features: selection

> 🇫🇷 [additional-features.fr.md](additional-features.fr.md) · Status: **Selected by the team on 2026-11-23** (revisable once, at the MVP milestone on 2026-12-14)

## Summary

| Id | Topic | Difficulty | Domain | Owner | Observable at MVP? |
|---|---|---|---|---|---|
| ENG-ADR | Architecture decision records | 1 | Software engineering | Romane | ✅ yes |
| ENG-EXT | Extensible connectors | 2 | Software engineering | Léandre | 🟡 partly (node interface + registry) |
| ENG-RETRY | Retries and idempotency | 2 | Software engineering | Thomas | ❌ after MVP |
| SEC-CRYPTO | Encryption at rest | 2 | Security | David | 🟡 partly (tokens encrypted) |
| SYS-HEALTH | Health checks | 1 | Systems | Romane | ✅ yes |
| SYS-SECRETS | Secrets management | 1 | Systems | David | ✅ yes |
| **Total D** | | **9** | 3 domains | | ≥ 3 points at MVP (1/3 of 9) |

Requirement: **D ≥ 2 × M = 8**. We take **9** to keep a one-point margin: a feature that is not fully delivered counts for nothing.

The last column is the forecast made at the Plan. What is actually observable is in [State at the MVP](#state-at-the-mvp-2026-12-14).

## State at the MVP (2026-12-14)

The subject asks for **observable progress on at least one third of the selected points** at the MVP (3 of 9). Progress is observable on **7 of 9 points**: every feature except ENG-RETRY. No feature has all of its criteria yet, so none counts as delivered: a feature only brings its points at the Final, once every criterion can be observed. The ticked boxes in the next section are the criteria met on `main`.

| Feature | Points | Criteria met | What is observable | Where to observe or demonstrate | Still to do |
|---|---|---|---|---|---|
| ENG-ADR | 1 | 3 of 5 | 23 ADRs, each with context, alternatives considered, decision, consequences, a date, a status and "Why this deserves a record". The workflow engine is [ADR-0008](../adr/0008-workflow-format.md); [ADR-0004](../adr/0004-mobile-client.md) was revised with its evidence (Flutter → React Native) | `docs/adr/` and its index | Check that every rejected alternative is rejected *for this project*; each member describes the product under a rejected option (defense). ADR-0011, 0013, 0014, 0015, 0016, 0018 and 0023 are still Proposed: each needs every member's approval on a PR to become Accepted |
| ENG-EXT | 2 | 3 of 5 | Node interface and registry; nodes registered at start-up from one list; `about.json` built from the registry; [`HOWTOCONTRIBUTE.md`](../../HOWTOCONTRIBUTE.md) (#267), whose worked example was checked: the new node appears in `about.json` with no other file touched | `server/src/nodes/`, `HOWTOCONTRIBUTE.md`, `GET /about.json`. Demo: follow the guide, `docker compose up -d --build server`, the node appears | The last node type added in its own commit, and the live addition at the Final (F10) |
| ENG-RETRY | 2 | 0 of 6 | Nothing yet | — | Everything: F05 and F06, from 16/12 |
| SEC-CRYPTO | 2 | 3 of 6 | Tokens encrypted with AES-256-GCM, stored as `v1:<key id>:…`; key read from `TOKEN_ENCRYPTION_KEYS` only; one altered byte is rejected. Unit tests also cover "no token in the subscription logs" and "older keys still decrypt" | [SEC-CRYPTO.md](../security/SEC-CRYPTO.md) (`psql` query, tamper test by hand), `npx vitest run src/oauth` | Before/after dump, log check on a full run, re-encryption script for rotation (F07) |
| SYS-HEALTH | 1 | 4 of 5 | `GET /health` reports `database` and `hookScheduler` separately, answers 503 when one is down, within 1 s even when the database hangs, with no error detail (#266) | `GET /health`. Demo: `docker compose stop db`, then `curl -i localhost:8080/health` answers 503 | Report the OIDC providers (#263) |
| SYS-SECRETS | 1 | 3 of 5 | `.env.example` lists every variable with a description and no value (#255); the product starts from a fresh clone with an empty `.env`; secrets come from the environment only (`.env` is excluded from the server image). gitleaks scans every commit of every PR in CI: #256 planted a fake secret and was blocked | CI job `gitleaks`, `.gitleaks.toml`, `.env.example` | Scan the whole history in CI (today only the PR's commits), grep the logs of a full run (F08) |

**Revision (M29)**: the selection may change for the last time at this milestone. Decision pending: each member's position is in #103 to #106.

## Selection rationale

1. **Synergy with the common base.** Every selected feature strengthens something the common base already requires: ADRs (documented decisions), HOWTOCONTRIBUTE.md (ENG-EXT), OAuth token storage (SEC-CRYPTO), Docker Compose configuration (SYS-SECRETS), autonomous hooks (SYS-HEALTH, ENG-RETRY). Little effort is spent on features that live beside the product.
2. **Three domains.** Engineering, security and systems, as the subject recommends.
3. **Against our weaknesses, not for comfort.** Owners are deliberately placed outside their main area where possible: Romane (UI/UX) owns two server/process features; Thomas (mobile) owns the retry engine.
4. **Risk.** No difficulty-3 feature: the MVP arrives three weeks after the start, and a failed large feature would cost 3 points at once. AI-NODE (3) is kept as a candidate for the one allowed revision at the MVP.

## Per feature: learning goal and acceptance criteria

### ENG-ADR (1): Romane
*Learning*: write down a decision so that someone absent can restate it and its cost.
- [x] ≥ 3 significant ADRs, one about the **workflow engine**, each saying why it deserved a record.
- [x] Each has context, real alternatives, decision, accepted consequences.
- [ ] Rejected alternatives rejected *for this project*.
- [x] Dated, with status; superseded ones point to their replacement.
- [ ] Any member can describe the product under a rejected option.
*Where observed*: `docs/adr/`.

### ENG-EXT (2): Léandre
*Learning*: design a plugin boundary (interface + registry) that keeps the engine closed to modification.
- [x] Common documented node interface (validation + execution).
- [x] Node types registered at start-up, no dynamic loading of third-party code.
- [ ] The commit adding the last node type touches only the node and its registration.
- [ ] `HOWTOCONTRIBUTE.md` procedure; a trivial node is added live during the defense.
- [x] New Action/REAction appears in `about.json` without a second catalogue.
*Where observed*: `server/src/nodes/`, git history, `HOWTOCONTRIBUTE.md`, `GET /about.json`.

### ENG-RETRY (2): Thomas
*Learning*: understand how retry, persistence and idempotence depend on each other.
- [ ] Bounded automatic retries with growing delays, stated in advance.
- [ ] No broker required.
- [ ] Side-effecting REActions protected against duplicates (idempotency key per run + node + attempt scope).
- [ ] Dead-letter store, inspectable and replayable.
- [ ] Evaluator removes the cause and replays a dead-lettered run successfully.
- [ ] Policy (attempts, delays) is configuration.
*Where observed*: `server/src/engine/retry`, dead-letter API + web view, configuration file.

### SEC-CRYPTO (2): David
*Learning*: authenticated encryption, key management and rotation.
- [ ] Demonstrate what a database dump exposed **before** encryption.
- [x] Third-party tokens encrypted with an authenticated cipher (AES-256-GCM); evaluator reads ciphertext.
- [x] Key outside source, repository and database; provisioning documented.
- [ ] No token (clear or encrypted) in logs of a full AREA run.
- [ ] Key rotation documented (key id stored with each ciphertext).
- [x] One altered byte → token rejected.
*Where observed*: `docs/security/SEC-CRYPTO.md` (evidence template), `psql` session, logs.

### SYS-HEALTH (1): Romane
*Learning*: dependency modelling and bounded checks.
- [ ] `GET /health` reports database, OIDC providers and hook scheduler separately (JSON).
- [x] Failing required dependency → failing status (HTTP 503).
- [x] Stopping the database container is identified.
- [x] Answers within 1 s even when a dependency is unreachable.
- [x] No secret, connection string or stack trace exposed.

### SYS-SECRETS (1): David
*Learning*: secret hygiene across code, history, images and logs.
- [ ] Secret scanning (gitleaks) over content and history is clean, in CI.
- [x] Complete `.env.example` with descriptions and harmless placeholders.
- [x] Fresh clone + `.env` from the example starts the product.
- [x] Secrets via environment only, never baked in images.
- [ ] No secret in any service log (grep a full run).

## Revision policy
The selection may be revised **once**, at the MVP (2026-12-14). Candidates if a feature turns out harder than expected: AI-NODE (3), SEC-DEPS (1), SYS-BACKUP (2). Any difficulty surprise is reported to the local manager immediately and noted for the post-mortem.
