# AREA server

NestJS application server (ADR-0002). See the root [README](../README.md) to run the whole stack with Docker Compose.

```bash
npm ci
npm run start:dev   # http://localhost:8080/health
npm test            # unit tests
npm run test:e2e    # end-to-end tests
npm run lint
```

`PORT` sets the listening port (default `8080`).
