# AREA Blocs

Brand guidelines of the AREA clients, "Blocs" direction. One source for the Android app (`mobile/`) and the web client (`web/`), so both feel like the same product.

French version: [README.fr.md](README.fr.md). Live, browsable version (tokens, component previews): https://claude.ai/artifact/VrCJUJfrmQ4xkNVQqhPLYH

- Mockups (16 screens + tab bar): https://claude.ai/artifact/JWEoKPwUMkHvSNfdPsbf9i#page-blocs
- Values in this document come from those mockups. Where a value is a proposal not drawn in them, it says **Proposal**.

## What is in this folder

| Path | Content |
|---|---|
| `README.md`, `README.fr.md` | This guide (EN, FR) |
| `charte-blocs.pdf`, `charte-blocs.fr.pdf` | The whole guide as a PDF (EN, FR): cover, guide, colour/type/radius plates, every component with its preview |
| `tokens.json` | Every token (colour, type, spacing, radius, size): the source of truth |
| `tokens.css` | The same tokens as CSS variables and `.text-*` classes, generated from `tokens.json` |
| `assets/logo/` | Logo in SVG; `assets/logo/png/` PNG exports (mark 32, 48, 192, 512; lockups) |
| `components/<Name>/` | `README.md` + `README.fr.md` (rules) and `preview.html` (open it in a browser) |

## 1. Principles

1. **Blocks, not chrome.** Content lives in big rounded pastel blocks on a white page. No shadows, no gradients, no borders around cards.
2. **Ink and paper.** One near-black (`ink`) for text and every primary action; white (`paper`) for the page. Colour comes only from the five pastels.
3. **Colour has a meaning.** A pastel tells what a block is (trigger, reaction, success, failure), never just decoration.
4. **Big and bold type.** One family, Manrope, heavy weights (700–800) for anything you scan.
5. **Plain words.** Sentences a non-developer understands: "Seulement si le titre contient « critical »", never `trigger.title`.
6. **Accessible by default.** Text at 4.5:1 or more, 48px touch targets, labels on every field, state not shown by colour alone.

## 2. Logo

**The bridge.** Two blocks, violet (the **Action**) and mint (the **REAction**), joined by a yellow arch: AREA links one service to another. Together the three shapes also draw an "A". The mark is made of the same rounded blocks as the interface, on an `ink` tile.

| File | Use |
|---|---|
| `area-mark.svg` | **Main mark**: the bridge on an ink tile. App icon, favicon, avatar |
| `area-lockup.svg` | Mark + ink wordmark, on light backgrounds (headers, sign-in screen, documents) |
| `area-lockup-paper.svg` | Mark + paper wordmark, on `ink` |
| `area-wordmark.svg` | Ink wordmark alone, on `paper`, `surface` or a pastel |
| `area-wordmark-paper.svg` | Paper wordmark alone, on `ink` |
| `area-mark-mono.svg` | Bridge in ink only, no tile: one-colour print, embossing |
| `area-mark-mono-paper.svg` | Bridge in paper only, no tile, on `ink` |

Files: [`assets/logo/`](assets/logo/).

### Construction

- Bridge on a 120 grid: arch outer radius 50, inner radius 14, 36 thick; legs 36 × 44, corner radius 10; gap 6 between arch and legs.
- Tile: 120 square, corner radius 32 (27%), fill `ink`; the bridge fills 77% of it, centred.
- Wordmark letters are drawn, not typed: never rebuild it with Manrope or another font. Stroke 24 on a 100 cap height, letter gap 12.
- Lockup: tile 100, gap 24, wordmark 56 high, centred on the tile.

### Colours

| Part | Token | Contrast on ink |
|---|---|---|
| Arch | `yellow` `#FFE58A` | 15.1:1 |
| Action leg (left) | `violet` `#E4DEFF` | 14.6:1 |
| REAction leg (right) | `mint` `#D3F3E3` | 15.9:1 |
| Tile | `ink` `#111111` | |

The order never changes: violet left, mint right, yellow on top.

### Clear space and minimum size

- Clear space on every side: at least a quarter of the mark's side.
- Mark: 24px minimum (it stays readable at 24px). Lockup: 120px wide minimum. Wordmark alone: 64px wide minimum.

### Don't

- Stretch, rotate, outline, add a shadow or a gradient.
- Swap the colours or use other tokens; use the coloured bridge without its ink tile (the pastels vanish on light backgrounds; use `area-mark-mono.svg` instead).
- Retype "AREA" in a font as a logo.
- Put the ink wordmark on `ink`, or the paper wordmark on a light background.

### Android icon

Adaptive icon: background `ink`, foreground the coloured bridge inside the 66dp safe zone of the 108dp canvas. Wiring it into `mobile/app.json` is a separate mobile task.

## 3. Colour

### Base

| Token | Hex | Use |
|---|---|---|
| `ink` | `#111111` | Text, primary buttons, active tab, switch on, field borders |
| `paper` | `#FFFFFF` | Page background, text on ink |
| `surface` | `#F1F1F3` | Neutral fills: back button, tab bar, idle chip, filter box, settings group, paused card |
| `text-secondary` | `#333333` | Secondary text **on pastels** |
| `text-muted` | `#555555` | Hints and captions **on paper or surface** |
| `icon-idle` | `#444444` | Inactive tab icons |
| `control-off` | `#767676` | Switch track off, placeholder |

Lines (decorative, never carry meaning): `line` `#E0E0E4`, `line-soft` `#ECECEF`, `line-divider` `#DDDDDD`, `track` `#E3E3E6`, `handle` `#D0D0D4`.

### Pastels: what each one means

| Token | Hex | Means | Services |
|---|---|---|---|
| `violet` | `#E4DEFF` | Trigger, "Si" block | GitHub, Discord |
| `mint` | `#D3F3E3` | Reactions, "Alors" block, success | Clock (Horloge), Spotify |
| `yellow` | `#FFE58A` | Retried run | Gmail, Google Calendar, Google |
| `pink` | `#FFD6D1` | Failure | Drive, Weather (Météo) |
| `blue` | `#D6E8FF` | (none) | Outlook, Microsoft |

Rules:
- Text on a pastel is `ink` or `text-secondary`, never `text-muted`.
- A paused or disabled card switches to `surface`.
- A new service takes the pastel of its company family; otherwise the least used one.

### Status

| Token | Hex | Use |
|---|---|---|
| `success` | `#1B7A43` | Success text/icon on mint or paper; "server reachable" dot |
| `danger` | `#B3261E` | Errors, destructive actions (text or 2px outline) |
| `warning-ink` | `#7A4E00` | "Retried" text/icon on yellow |
| `accent` | `#4B3BD6` | Link pressed/hover; "good" password strength |
| `strength-medium` | `#C26A00` | "Medium" strength bar only, never text |
| `alert-icon` | `#FFB4A8` | Warning icon inside the black alert banner |

A run state always pairs colour **and** an icon and a word: ✓ Réussi (mint/success), ! Échec (pink/danger), ↻ Relancé (yellow/warning-ink).

### Overlays

`overlay` `rgba(17,17,17,0.45)` behind a bottom sheet. `glass` `rgba(255,255,255,0.7)` and `glass-strong` `rgba(255,255,255,0.75)` for marks, chips and badges set on a pastel.

### Contrast (WCAG 2.x, checked)

| Pair | Ratio |
|---|---|
| ink on paper / paper on ink | 18.9 |
| ink on any pastel | 14.2 – 15.9 |
| text-secondary on any pastel | 9.5 – 10.6 |
| text-muted on paper / surface | 7.5 / 6.6 |
| danger on paper / pink | 6.5 / 4.9 |
| success on paper / mint | 5.4 / 4.5 |
| warning-ink on yellow | 5.8 |
| control-off on paper | 4.5 (limit: placeholders and switch only) |

The Android app checks these pairs in `mobile/src/theme.test.ts`.

### Theme

Light only. The app stays light when the phone is in dark mode. A dark theme would need its own ADR.

## 4. Typography

Family: **Manrope** (Google Fonts, weights 500–800), fallback `system-ui, sans-serif`. On Android, bundle it with `expo-font` (needs an ADR: new library). Until then the system font is the fallback.

| Style | Size / line | Weight | Tracking | Use |
|---|---|---|---|---|
| `screen-title` | 34 / 40 | 800 | -1px | H1 of tab screens and sign-in |
| `block-label` | 34 / 36 | 800 | 0 | "Si" / "Alors" in detail |
| `hero-title` | 32 / 38 | 800 | -1px | Title in a pastel hero |
| `detail-title` | 30 / 36 | 800 | -1px | Detail screen title |
| `section-title` | 26 / 32 | 800 | -0.5px | Empty state; block word in creation |
| `stat` | 24 / 30 | 800 | 0 | Number in a stat tile |
| `sheet-title` | 20 / 26 | 800 | 0 | Bottom sheet title |
| `card-title` | 18 / 22 | 800 | 0 | Workflow card, step line in a block |
| `tile-title` | 16 / 22 | 800 | 0 | Service tile name |
| `button-l` | 17 / 22 | 700 | 0 | Primary button |
| `body` | 16 / 24 | 400 | 0 | Paragraphs, field value |
| `row-title` | 15 / 21 | 700 | 0 | List row, reaction row |
| `body-s` | 15 / 22 | 400 | 0 | Hero sub-text, footer line |
| `label` | 14 / 20 | 700 | 0 | Field label, chip, inline action |
| `caption` | 13 / 18 | 400 (600) | 0 | Details, timestamps |
| `overline` | 12 / 16 | 800 | +1px, UPPERCASE | "QUAND", "ACTIONS" |
| `badge` | 11 / 14 | 800 | 0 | Service status badge |

Rules: sentence case everywhere (no Title Case); only `overline` is uppercase. Sizes are `sp` on Android and follow the system text size: layouts must grow, not clip.

## 5. Shape

Soft, rounded blocks. The larger the element, the larger the radius.

| Token | Value | Use |
|---|---|---|
| `radius-xs` | 4 | Step bar (3 for strength bars) |
| `radius-s` | 12 | 40px mark |
| `radius-m` | 14 | 44px mark, filter selects, segmented control |
| `radius-l` | 16 | Text fields, sheet choices |
| `radius-xl` | 18 | Secondary button, reaction row, stat tile |
| `radius-2xl` | 20 | Primary button, alert banner, chips |
| `radius-3xl` | 22 | Service tile, trigger summary, filter box |
| `radius-4xl` | 24 | Workflow card, creation block, hero, settings group |
| `radius-5xl` | 28 | Detail blocks, bottom sheet top corners |
| `radius-full` | 999 | Tab bar, active tab, switch, avatar, server chip |

Service marks (monograms) use about 30% of their side: 28→9, 36→11, 40→12, 44→14.

Empty-state illustration: four 120px blocks mixing shapes (square 24, pill 60, arch 60/60/24/24, dashed 3px ink outline with a +).

No shadows. Depth only through colour (pastel block on paper, white row on pastel).

## 6. Spacing and layout

4px base: `space-1` 4, `space-1.5` 6, `space-2` 8, `space-2.5` 10, `space-3` 12, `space-3.5` 14, `space-4` 16, `space-5` 20, `space-6` 24, `space-9` 36, `space-10` 40.

Mobile frame: 390 × 844.
- Tab screens: header padding 36 top, 20 sides; content 16 sides; tab bar zone 96 at the bottom.
- Pushed screens (detail, creation): padding 40 top, 16 sides, 24 bottom; gap 12–14.
- Forms (sign-in, sign-up): padding 48/40 top, 24 sides; gap 18; fields gap 12.
- Grids: workflow cards 2 columns gap 12; service tiles 2 columns gap 10; stats 3 columns gap 8.
- Primary action sits at the bottom of the screen, full width.

Sizes: `control-xl` 56, `control-field` 54, `control-l` 52, `control-m` 48, `control-s` 44, chip 40, tab bar 64, rows ≥ 64, workflow card ≥ 176, service tile ≥ 112. Field and outline borders: 2px.

Touch targets: 48dp minimum on Android. The 44px round buttons of the mockups keep a 48px touch area (`hitSlop`).

## 7. Iconography

- Line icons, 24×24 viewBox, drawn at 18–24px, stroke 2–2.8, round caps and joins, `currentColor`. No filled icons, no emoji.
- Set used: back chevron, forward chevron, plus, close ✕, warning triangle, tab icons (workflows = three lines + dot, services = 2×2 rounded squares, history = clock, settings = 8-tooth gear).
- **Services are shown by monograms, not logos**: two letters (GH, GM, DC…), weight 800, on a `glass` square on the service pastel. Never copy a brand logo.
- Icons are decorative (`aria-hidden`); the control carries the label.

## 8. Components

Each has a live preview and its rules in the Components view.

| Component | Key values |
|---|---|
| Button | Primary 56 / r20 / ink / 17-700; Secondary 52 / r18-20 / 2px ink outline; Danger outline; Text danger |
| IconButton | 44 round surface (back, close); 52 r18 ink (new workflow) |
| TextField | Label 14-700 above, field 52–54 / r16 / 2px ink / 16 |
| Select | Same as field; 48 / r14 in the filter box |
| WorkflowCard | Pastel, r24, padding 14, min 176, mark + switch, name 18-800 |
| ServiceTile | Pastel, r22, padding 12, min 112, mark + badge |
| Block | "Si" violet / "Alors" mint, r28 (detail) or r24 (creation) |
| FilterBox | Surface, r22, "Seulement si…", 2 selects + value (48, r14) |
| Chip | 40 high, r20, active ink/paper, idle surface/ink |
| Switch | 48×28 (56×32 in detail), ink on, control-off off, white knob |
| TabBar | 64 pill on surface, 4 icon-only tabs, active = ink pill |
| ListRow | ≥ 64, title 15-700, detail 13 muted, divider line |
| AlertBanner | Ink, r20, alert-icon, white text, inline action |
| StatusBadge | Mint ✓ / Pink ! / Yellow ↻ squares + word |
| StepBar | 3 segments 8 high r4, ink done / track to do, "2/3" |
| BottomSheet | Overlay, paper, top r28, handle 40×5, choices 56 r16 pastel |

## 9. Voice and content

- French first, English second; every string is translated (both clients).
- "vous", short sentences, verbs on buttons ("Créer le workflow", "Se connecter", "Réparer").
- The IF / THEN model is said with the words **Si** / **Alors** (EN: **If** / **Then**), and the filter with **Seulement si…** (EN: **Only if…**).
- Errors say what happened and what to do: "Sauvegarde Drive a échoué : reconnectez Google."
- Relative times: "il y a 12 min", "hier, 18:40".

## 10. Using it in code

### Web (CSS variables)

```css
:root {
  --ink: #111111; --paper: #FFFFFF; --surface: #F1F1F3;
  --text-secondary: #333333; --text-muted: #555555; --control-off: #767676;
  --violet: #E4DEFF; --yellow: #FFE58A; --mint: #D3F3E3; --pink: #FFD6D1; --blue: #D6E8FF;
  --success: #1B7A43; --danger: #B3261E; --warning-ink: #7A4E00; --accent: #4B3BD6;
  --radius-l: 16px; --radius-xl: 18px; --radius-2xl: 20px; --radius-4xl: 24px; --radius-5xl: 28px;
  --font-sans: Manrope, system-ui, sans-serif;
}
```

The full list is in `tokens.css` (import it as is) and `tokens.json`.

### Web layout (Proposal)

The mockups are mobile only. Suggested adaptation for `web/`:
- Same tokens and components; content column max 1120px, side margin 24.
- Workflow cards and service tiles: `grid-template-columns: repeat(auto-fill, minmax(240px, 1fr))`.
- Tab bar becomes a top or left navigation with the same pill style (active = ink pill).
- Workflow builder: "Si" and "Alors" blocks side by side above 960px, stacked below.
- Bottom sheet becomes a centered dialog (r28 on all corners) above 640px.
- Focus ring: 2px `accent` outline with 2px offset (keyboard users).

### Android

`mobile/src/theme.ts` holds the tokens used so far (`colors`, `spacing`, `radius`, `fontSize`, `fontWeight`, `minTouchSize`). New values from this guide are added there when a screen needs them.

## 11. Sources

- Mockups artifact (link above): one artboard per screen, values copied from them.
- Folder in the repository: `docs/design/`.
- Changes to this guide go through a PR reviewed by both client owners (Thomas, Romane).
