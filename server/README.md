# AREA server

NestJS application server (ADR-0002). See the root [README](../README.md) to run the whole stack with Docker Compose.

```bash
npm ci
npm run start:dev   # http://localhost:8080/health
npm test            # unit tests
npm run test:e2e    # end-to-end tests (needs Docker, see below)
npm run lint
```

The e2e tests need a real PostgreSQL. Without `DATABASE_URL`, `npm run test:e2e`
starts a throwaway `postgres:18` container on a free local port and removes it
afterwards, so only Docker is required. With `DATABASE_URL` set (as in CI), it
uses that server instead; its user must be allowed to create databases.
Arguments go to vitest: `npm run test:e2e -- src/engine`.

`PORT` sets the listening port (default `8080`).
