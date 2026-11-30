# Spike: Svelte 5 + Svelte Flow
- Author(s): Romane
- Date / timebox: 2026-11-30 / 40 min (setup excluded), minutes used: _to fill_
- Steps reached (1..n): 2, 3, 4 (step 1 not targeted: Vite SPA exists, no `GET /ping` call)
- Versions: Svelte 5.59, Vite 8.4, TypeScript 6.0, `@xyflow/svelte` 2.0.3, `axe-core` 4.14.1

## Where we were when time ran out
All three "In the 40 min" steps are reached, checked in the browser with the keyboard only:

- **Step 2**: 3-node graph (trigger → condition → reaction). Svelte Flow gives, out of the box:
  Tab to a node, Enter to select it, arrow keys to move it (with an `aria-live` announcement),
  Delete to remove it. A side form adds what the library does not do by keyboard: rename a node,
  add a node, add and remove a link (From / To selects), remove a node. Graph and form stay in sync
  (`bind:nodes` / `bind:edges`).
- **Step 3**: English / French switchable at runtime, with a small dictionary module
  (`src/lib/i18n.svelte.ts`, no library). The switch also updates `<html lang>`, Svelte Flow's
  screen-reader texts and control labels (`ariaLabelConfig`) and the link labels.
- **Step 4**: axe-core (rules `wcag2a`, `wcag2aa`, `wcag21a`, `wcag21aa`, `best-practice`),
  run in the page on the running app:

  | Locale | Violations | Passes | Needs review |
  |---|---|---|---|
  | en | 0 | 42 | 2 |
  | fr | 0 | 42 | 2 |

  Both "needs review" items come from Svelte Flow: `aria-prohibited-attr` on `.svelte-flow__controls`
  (an `aria-label` on a `div` with no role), and `color-contrast` on 19 nodes that axe cannot compute
  because the canvas overlaps them. Lighthouse was not run.

Known gaps left open:
- Tab order reaches the links before the nodes (DOM order of Svelte Flow).
- After deleting a node with the keyboard, focus falls back to `<body>`.
- The arrow-move announcement keeps the direction in English ("right") in French mode:
  Svelte Flow passes it as an English word to the message function.

## What consumed the most minutes
- Finding out why **Delete** did nothing: Svelte Flow's default `deleteKey` is `Backspace` only,
  while its own screen-reader text says "Press delete". Fixed with `deleteKey={['Delete', 'Backspace']}`.
- Svelte Flow's node descriptions are **named backwards**: with keyboard a11y on, it reads
  `node.a11yDescription.keyboardDisabled`. Found by reading the library source.
- Default link labels are English and use ids ("Edge from 1 to 2"); replaced by translated
  labels with node names, recomputed on rename and on language change.
- Stale dev-server errors after deleting the generator's demo files looked like real bugs.

## What we would need to go further
- Keyboard **connection** of nodes inside the canvas (the library has none; we used a form).
  For the MVP, a list-based builder with the graph as a preview (option already noted in ADR-0005)
  looks safer than pushing more keyboard behaviour into the canvas.
- Focus management after delete, and a node/link order that follows the workflow.
- Translating the direction word of the move announcement (wrap Svelte Flow's message).
- axe in CI (Playwright + `@axe-core/playwright`) instead of a manual run, and a Lighthouse run.

## Security observations (auth libs, validation, defaults, known CVEs)
- `npm audit`: 0 vulnerabilities after installing `@xyflow/svelte` and `axe-core`.
- Svelte escapes text interpolation by default; node labels typed by the user are rendered as text,
  no `{@html}` used.
- No auth, no network calls in this spike, so nothing to say on auth libraries or input validation.

## AI (proposed, see below)
- Level of help: high (the AI wrote the code; the human drove and reviewed). _To confirm._
- What the AI did well: read the installed library's source to check its real props and defaults
  instead of guessing; tested every step in the browser with real key presses; spotted the
  Delete / Backspace mismatch and the English edge labels.
- Where it was wrong or invented an API: first filled the two node-description keys the wrong way
  round (followed the key names, not the library's behaviour); first test of Tab order assumed
  nodes came before links; first read the stale dev-server errors as current. No invented API.

## Verdict (1 line)
Svelte 5 + Svelte Flow holds on the three risky steps in 40 min (keyboard, runtime i18n, 0 axe violations); three Svelte Flow 2.0.3 accessibility defects (Backspace-only delete, description keys named backwards, English id-based edge labels) each take a one-line workaround, and connecting nodes with the keyboard still has to be designed, as with React: no blocker found, the React/Svelte choice comes down to W6.
