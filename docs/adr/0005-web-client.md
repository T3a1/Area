# 0005. Web client technology

- **Status**: Accepted
- **Date**: 2026-12-07
- **Why this deserves a record**: the web client hosts the builder, the most complex and most accessibility-sensitive screen of the product.

## Context
See [tech-selection-frontend.md](../plan/tech-selection-frontend.md#part-a-web-client). SPA only (no full-stack framework), builder with node editing and data mapping, keyboard-accessible, WCAG AA, two languages.

Evidence: both candidates were spiked by Romane on the same three risky steps (keyboard builder, runtime i18n, axe audit):
- **React + React Flow** ([`spikes/web-react/`](../../spikes/web-react/SPIKE.md), #9): 3/3 steps in 40 min, 0 axe violations; three React Flow 13 accessibility defects, each fixed with a one-line workaround; connecting nodes with the keyboard needs a side form.
- **Svelte 5 + Svelte Flow** ([`spikes/web-svelte/`](../../spikes/web-svelte/SPIKE.md), #10): same result and the same kind of defects; the spike verdict is that the choice comes down to team skill (W6).

## Alternatives considered
- **Svelte 5 + Vite (SPA)**: member experience, less code, Svelte Flow available; rejected because the spikes found no technical difference, and React keeps the larger ecosystem for the builder (React Flow, React Aria) and the same component model as the mobile client (ADR-0004).
- **Vue 3**: no decisive advantage over the two above for this team.
- **Angular**: too heavy for one full-time web developer.
- **Next.js / SvelteKit SSR**: full-stack, discouraged by the subject.

## Decision
**React + Vite** (SPA, TypeScript strict), **React Flow** (`@xyflow/react`) for the builder, `react-i18next` for English and French, API client generated from the OpenAPI description, Playwright for E2E, axe-core in CI (`@axe-core/playwright`).

## Consequences
- ➕ Largest ecosystem for graph editing and accessible components; scored highest in the matrix (A.3, 63/65 excluding W6).
- ➕ TypeScript and React shared in mind with the mobile client (React Native, ADR-0004), while the two codebases stay separate.
- ➖ React Flow 13 has accessibility defects (inverted `keyboardDisabled` description, English edge labels, Backspace-only delete): we keep the spike workarounds and pin the version until fixed upstream.
- ➖ React Flow has no keyboard way to draw an edge: the builder keeps an accessible side form to connect nodes, or falls back to a step list with a graph preview if screen-reader tests fail.
- ➖ Bundle size (528 kB, 173 kB gzip in the spike): the builder is code-split.
