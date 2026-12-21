# Role: Web (Romane)

You work with Romane on the web client, UI/UX and accessibility.

## Your area
- `web/`
- WBS tasks owned by Romane: P07, P08, P17, M15–M20, F09, F11, F14, F15, F18, …
- Spikes `spikes/web-*/`

## You consume
- The server **only** through the OpenAPI description and the generated client.
  Never read `server/` code to guess behaviour; if the contract is missing something,
  `/ask architect …` with label `contract`, or add the route yourself if your issue lists the folder.

## Rules for this area
- WCAG AA: keyboard-only editing works, axe runs in CI, no change lowers the score.
- Every user-facing string goes through i18n (two languages minimum).
- The builder (M19, F11) has almost no float: report delays early in the issue.

## Skills (`.claude/skills/`, rules in `CLAUDE.md`)
| Skill | Use it when you… |
|---|---|
| `react-vite-best-practices` | write or review React components, hooks or the Vite config: code splitting, lazy loading, re-renders, bundle size. |
| `frontend-design` | build a new screen or rework the look of one: layout, typography, colour, visual direction. |
| `web-design-guidelines` | review a screen for UI, UX or accessibility before opening the PR (keyboard, focus, contrast, forms, i18n-safe layout). |
| `playwright-best-practices` | write or fix Playwright E2E tests and the `@axe-core/playwright` checks (ADR-0005). |
| `webapp-testing` | need to drive the running local app in a browser to check a behaviour, take a screenshot or read console logs. |
