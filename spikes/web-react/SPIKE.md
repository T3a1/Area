# Spike: React + React Flow
- Author(s): Romane
- Date / timebox: 2026-11-30 / 40 min (setup excluded)
- Steps reached (1..n): 2, 3, 4 (all "In the 40 min" steps; step 1 not in scope)

Versions: React 19.3.1, Vite (create-vite 9.4.0, `react-ts` template), @xyflow/react 13.0.3,
i18next 27.2.10, react-i18next 18.0.3, axe-core 4.14.1.

## Where we were when time ran out
- **Step 2, reached.** 3-node graph (trigger → condition → reaction). Keyboard only:
  Tab to a node or edge, Enter/Space to select, arrow keys to move, Delete or Backspace to remove.
  A side panel renames the selected node, adds a node and connects two nodes (two `<select>` and
  a button), because React Flow has no built-in keyboard way to draw an edge.
  Focus order is logical: edges, nodes, graph controls, panel.
- **Step 3, reached.** English/French selector, switch at runtime with `react-i18next`.
  Translated: UI strings, `<html lang>`, React Flow's built-in ARIA strings (`ariaLabelConfig`)
  and edge labels. Node labels are user data and are not translated.
- **Step 4, reached (axe only).** axe-core 4.14.1, rules WCAG 2.1 A/AA + best practices, run in
  the browser on the dev build: **0 violations**, 33 passes (EN, nothing selected) and 34 passes
  (FR, a node selected). 1 "incomplete" to check by hand: `aria-prohibited-attr` on
  `.react-flow__controls` (`aria-label` on a `div` without a role, set by the library).
  Lighthouse not run.

## What consumed the most minutes
- Delete key: React Flow's own screen-reader text says "Press delete", but `deleteKeyCode`
  defaults to `Backspace`. Fixed with `deleteKeyCode={['Delete', 'Backspace']}`, but the prop is
  not applied by hot reload: a full page reload was needed before it worked, which first looked
  like the fix had failed.
- Localising React Flow's ARIA strings:
  - the node description is not taken from `node.a11yDescription.default`: in 13.0.3 the
    condition is inverted and `node.a11yDescription.keyboardDisabled` is shown when the keyboard
    is enabled. Workaround: set both keys to the same text.
  - the default edge `aria-label` is hard-coded English with node ids
    (`Edge from trigger to condition`) and is not in `ariaLabelConfig`. Workaround: set
    `ariaLabel` on every edge from the node labels with `t()`.
- Checking the typings of @xyflow/react 13, i18next 27 and react-i18next 18, newer than what
  the AI knew (see AI section).

## What we would need to go further
- Report the inverted `keyboardDisabled` condition upstream (xyflow) or pin a fixed version.
- A real keyboard way to connect nodes inside the canvas (or keep the side form as the
  accessible path), and a screen reader test (NVDA / Orca), not only axe.
- Lighthouse score, and axe in CI (`@axe-core/playwright`), as in the selection doc.
- Bundle size: 528 kB (173 kB gzip) for the spike, React Flow included; code-split the builder.

## Security observations (auth libs, validation, defaults, known CVEs)
- `npm audit`: 0 vulnerabilities (production and dev). 31 production packages in the tree.
- React escapes text by default; no `dangerouslySetInnerHTML` and no `eval` in the spike code.
- i18next is set with `interpolation.escapeValue: false`, which is safe only because React
  escapes the result; never pass translated strings to raw HTML.
- No auth or validation in scope for this layer's steps.

## AI (proposed, see below)
- Level of help: high (the AI wrote all the code; Romane drove and reviewed)
- What the AI did well: checked the installed typings and library source before using APIs it
  did not know; tested every step with the keyboard in the browser; found the root cause of the
  two ARIA problems in the library source.
- Where it was wrong or invented an API: no invented API. It trusted React Flow's ARIA text and
  assumed Delete removed a node (it did not); it miscounted Shift+Tab presses during a test
  (test slip, not code).

## Verdict (1 line)
React + React Flow holds on the three risky steps in 40 min (keyboard, runtime i18n, 0 axe violations); three React Flow 13 accessibility defects each take a one-line workaround, but connecting nodes with the keyboard still has to be designed: favourite confirmed, subject to W6.
