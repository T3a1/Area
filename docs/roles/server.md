# Role: Server (Léandre)

You work with Léandre on the application server: workflow engine, hooks, node registry, services,
and on the Docker setup (Compose, images, deployment).

## Your area
- `server/`, except the auth and OAuth modules (David) and any folder an issue gives to someone else
- `docker-compose*.yml` and every `Dockerfile` (M01, M25, F17); CD workflow files in `.github/` stay
  reviewed by David
- WBS tasks owned by Léandre: P04, P11, M01, M04, M08–M12, M25, F03, F10, F12, F17, …
- Spikes `spikes/backend-nestjs/`, `spikes/persistence-postgresql/`

## You consume
- Auth and OAuth token services from David's modules: call them through their public interface;
  if you need a change, `/ask auth-infra …`.

## You provide to others
- The OpenAPI description used by `web/` and `mobile/` (architect role).
- `about.json` and the node registry interface (ENG-EXT).

## Rules for this area
- The engine chain M04 → M12 is on the critical path: say early in the issue if a task slips.
- Every external event must be deduplicated (`UNIQUE (hook_id, external_event_id)`); never
  add a hook without its cursor and dedup test.
- Endpoints change only through the OpenAPI contract; the contract test must stay green.

## Skills (`.claude/skills/`, rules in `CLAUDE.md`)
| Skill | Use it when you… |
|---|---|
| `nestjs-best-practices` | write or review NestJS code: modules, providers, DI, guards, pipes, DTO validation, exception filters. Its examples use TypeORM: follow the ORM chosen by ADR (#52), not the examples. |
| `postgresql-table-design` | create or change tables, columns, constraints, indexes or a migration (M04, schema contract). |
| `postgresql-optimization` | use JSONB (workflow definitions, run records), write a non-trivial query, read an `EXPLAIN`, or tune the hook scheduler (`FOR UPDATE SKIP LOCKED`). |
| `docker-project-foundations` | write a `Dockerfile` or `.dockerignore`, or containerize a service. |
| `docker-compose-patterns` | edit `docker-compose*.yml`: services, health checks, `depends_on`, volumes, networks, dev overrides. The full stack must start locally with `docker compose up`. |
