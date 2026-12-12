# ServiceTile

Tile of one service in the 2-column grid of the Services screen.

- Fill: the service pastel. `radius-3xl` (22), padding 12, min height 112.
- 36px monogram (`glass-strong`, radius 11) and a badge: "Connecté" (`glass-strong` / `ink`) or "À relier" (`ink` / `paper`), 24 high, `radius-s`, `badge` (11/800). Services without account (Clock, Weather) have no badge.
- Name `tile-title` (16/800), counts "3 actions · 2 réactions" 12/600 `text-secondary`.
