# 0023. Web styling: Tailwind CSS on the Blocs tokens

- **Status**: Accepted
- **Date**: 2026-12-21
- **Why this deserves a record**: it adds a build dependency to the web client and changes how every page of it is styled.

## Context
The web client had one hand-written CSS file per feature (`auth.css`, `WorkflowBuilderPage.css`, `AppShell.css`, …) on top of the Blocs tokens (`docs/design/tokens.css`, copied to `web/src/styles/blocs.css`). The same buttons, fields, cards and alerts were styled again in each file, class names drifted, and a change to the charter meant editing several files. The team asked to keep the Blocs charter and to use **Tailwind CSS** for the web overhaul (#84, #239, #99, #240).

Constraints for this project:
- The Blocs tokens stay the single source of truth: `web/src/styles/blocs.css` must stay identical to `docs/design/tokens.css` (`tests/tokens.test.ts`).
- Light theme only, WCAG 2.2 AA (contrast, focus, 24 px targets), checked by axe in the Playwright tests.
- Vite 8 build (ADR-0005), self-hosted, nothing loaded from a CDN (ADR-0006).

## Alternatives considered
- **Keep plain CSS per feature**: no new dependency, but it is what produced the duplication above.
- **CSS Modules**: scoped names, but the same rules are still written again in each module, and nothing stops a value outside the tokens.
- **A component library (MUI, Chakra, …)**: ready-made widgets, but their own design system fights the Blocs charter and adds far more weight than we need.

## Decision
- **Tailwind CSS 4** with its Vite plugin (`tailwindcss`, `@tailwindcss/vite`).
- `web/src/styles/app.css` imports Tailwind and `blocs.css`, then **replaces Tailwind's default palette and radii** with the Blocs variables in `@theme inline` (`bg-violet`, `text-secondary`, `rounded-2xl`, …) and adds the Blocs type scale as utilities (`type-screen-title`, `type-body`, …). A colour or radius outside the charter has no class.
- Repeated patterns live in small components in `web/src/ui/` (`Button`, `TextField`, `Card`, `Alert`, `Switch`, …) and in `ui/styles.ts`, not in global CSS.
- The only global rules are in `@layer base`: page colours and font, headings, links and the `:focus-visible` ring.

## Consequences
- ➕ One place for the charter: changing a token in `docs/design/tokens.css` changes every page.
- ➕ No per-feature CSS file: a component carries its own styling, and unused styles are not shipped.
- ➕ The type scale and colours are named as in the charter, so mockups map to classes directly.
- ➖ Long `className` strings in some components; the shared components in `web/src/ui/` keep them out of the pages.
- ➖ A new dependency to keep up to date, and the team has to learn the Tailwind class names.
- ➖ Tailwind's default colours and radii are not available on purpose: a value missing from the charter must be added to the tokens first.
