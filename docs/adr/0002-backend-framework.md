# 0002. Back-end framework

- **Status**: Accepted
- **Date**: 2026-12-07
- **Why this deserves a record**: the server holds all business logic and the OpenAPI contract; changing it later means rewriting most of the product.

## Context
See [tech-selection-backend.md](../plan/tech-selection-backend.md). Needs: OpenAPI served and contract-tested, OIDC + OAuth2 libraries, background hooks, extensible service modules, a 3-week MVP with four students who know TypeScript.

Evidence: the NestJS spike ([`spikes/backend-nestjs/`](../../spikes/backend-nestjs/SPIKE.md), #6) reached every step (distance 5/5 in `spikes/DISTANCE.md`), and its contract test caught a real validation bug (`@ValidateNested` accepts a missing object). The ASP.NET Core spike (#7) was not run, so the velocity comparison below was not made; the team keeps NestJS.

## Alternatives considered
- **ASP.NET Core**: strongest on maturity, performance and built-in auth; rejected *for now* because only one member knows C# and the web client will be TypeScript, so the team would work in two languages on the critical path. Its spike (#7) was not run before the MVP.
- **FastAPI**: fastest OpenAPI story; rejected for this project because persistent background jobs and large-project structure need more assembly.

## Decision
**NestJS** (TypeScript, Node.js LTS), OpenAPI via `@nestjs/swagger`, DTO validation with `class-validator`, one Nest module per service.

## Consequences
- ➕ One language shared with the web client; generated typed client.
- ➕ Module/provider pattern supports a node registry without touching the engine (ENG-EXT).
- ➖ Large npm dependency tree increases supply-chain risk; we accept it with lockfiles, `npm audit` and Dependabot in CI.
- ➖ Decorator-based OpenAPI can drift from behaviour; we accept it and add a contract test in CI.
