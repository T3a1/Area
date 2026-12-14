# Architecture Decision Records

> 🇫🇷 [README.fr.md](README.fr.md)

One file per significant decision, numbered in order: `NNNN-<slug>.md` (English) and `NNNN-<slug>.fr.md` (French).

Format (adapted from Michael Nygard's template and MADR):

- **Status**: `Proposed` → `Accepted` → (`Deprecated` | `Superseded by NNNN`). A superseded record is never deleted; it links to its replacement.
- **Date** of the last status change.
- **Why this deserves a record**: one sentence (required by ENG-ADR).
- **Context**: the forces at play, for *this* project.
- **Alternatives considered**: real options, rejected *for this project*, not declared universally bad.
- **Decision**.
- **Consequences**: positive and **at least one negative consequence we accept**.

| # | Title | Status |
|---|---|---|
| [0001](0001-record-architecture-decisions.md) | Record architecture decisions | Accepted |
| [0002](0002-backend-framework.md) | Back-end framework | Accepted |
| [0003](0003-persistence.md) | Persistence | Accepted |
| [0004](0004-mobile-client.md) | Android client technology | Accepted |
| [0005](0005-web-client.md) | Web client technology | Accepted |
| [0006](0006-self-hosted-deployment.md) | Self-hosted deployment | Accepted |
| [0007](0007-orm-and-job-scheduling.md) | ORM and job scheduling | Accepted |
| [0008](0008-workflow-format.md) | Workflow definition format and engine model | Accepted |
| [0009](0009-openapi-client-generator.md) | OpenAPI client generator for web and mobile | Accepted |
| [0010](0010-versioning-and-releases.md) | Versioning and releases | Accepted |
| [0011](0011-node-schema-format.md) | Node parameter and output schema format | Accepted |
| [0012](0012-mobile-testing.md) | Mobile test tooling | Accepted |
| [0013](0013-web-router.md) | Web client router | Accepted |
| [0014](0014-token-encryption.md) | OAuth token storage and encryption | Accepted |
| [0015](0015-hook-polling-and-deduplication.md) | Hook polling and event deduplication | Proposed |
| [0016](0016-local-auth.md) | Local authentication: password hashing, confirmation mail, session | Proposed |
| [0017](0017-mobile-navigation.md) | Mobile navigation | Accepted |
| [0018](0018-google-sign-in.md) | Google sign-in (OIDC) brokered by the server | Proposed |
| [0019](0019-mobile-vector-icons.md) | Mobile vector icons | Accepted |
| [0020](0020-mobile-splash-screen.md) | Mobile native splash screen | Accepted |
| [0021](0021-mobile-animations.md) | Mobile animations | Accepted |
| [0022](0022-mobile-font.md) | Mobile font: Manrope | Accepted |
| [0023](0023-web-styling-tailwind.md) | Web styling: Tailwind CSS on the Blocs tokens | Proposed |
