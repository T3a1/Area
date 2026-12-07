# Shared agent skills

Skills give every teammate's Claude stack-specific guidance. Each skill is a folder with a
`SKILL.md`; Claude Code loads it when a task matches its description. **When** to use each one,
per area, is written in the role files (`docs/roles/*.md`); the shared rules are in `CLAUDE.md`
("Skills"). ADRs and role rules always win over a skill's examples.

Skills are copied (not symlinked) and pinned in `/skills-lock.json`. Update them only through a PR:
`npx skills update --project`, then review the diff.

| Skill | Area | Source (pinned commit) | Purpose |
|---|---|---|---|
| `nestjs-best-practices` | server, auth | `Kadajett/agent-nestjs-skills` (3986e0c) | NestJS modules, DI, guards, validation, errors |
| `postgresql-table-design` | server, auth | `wshobson/agents` (e66c24f) | Schema, types, constraints, indexes |
| `postgresql-optimization` | server | `github/awesome-copilot` (8d5f0a6) | JSONB, advanced queries, `EXPLAIN` |
| `docker-project-foundations` | server (Docker) | `docker/skills` (1d27559) | Dockerfile, `.dockerignore` |
| `docker-compose-patterns` | server (Docker) | `docker/skills` (1d27559) | Local stack with Docker Compose |
| `react-vite-best-practices` | web | `AsyrafHussin/agent-skills` (ae1c999) | React + Vite performance and patterns |
| `frontend-design` | web | `anthropics/skills` (c82f95b) | Visual direction for new or reworked screens |
| `web-design-guidelines` | web | `vercel-labs/agent-skills` (5a37a63) | UI, UX and accessibility review (rules bundled, no network) |
| `playwright-best-practices` | web, CI | `currents-dev/playwright-best-practices-skill` (0b75b58) | Playwright E2E and axe tests |
| `webapp-testing` | web | `anthropics/skills` (c82f95b) | Drive the local app in a browser: checks, screenshots, logs |
| `vercel-react-native-skills` | mobile | `vercel-labs/agent-skills` (5a37a63) | React Native components and patterns |
| `react-native-best-practices` | mobile | `callstackincubator/agent-skills` (59e9d17) | React Native performance (TTI, FPS, memory, bundle) |
| `expo-native-ui` | mobile | `expo/skills` (1223b9b) | Native-feeling Expo screens (Android first) |
| `expo-data-fetching` | mobile | `expo/skills` (1223b9b) | API calls, auth, loading/error states, caching |
| `react-native-testing` | mobile | `callstack/react-native-testing-library` (a3ece5f) | Component tests with RNTL |

Rejected on purpose: `supabase-postgres-best-practices` (Supabase-oriented; we self-host
PostgreSQL) and `vercel-react-best-practices` (Next.js and Server Components; our web client is a
Vite SPA).
