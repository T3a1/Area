# ServiceTile

Tuile d'un service dans la grille à 2 colonnes de l'écran Services.

- Fond : le pastel du service. `radius-3xl` (22), marge 12, hauteur min 112.
- Monogramme de 36 (`glass-strong`, rayon 11) et un badge : « Connecté » (`glass-strong` / `ink`) ou « À relier » (`ink` / `paper`), 24 de haut, `radius-s`, `badge` (11/800). Les services sans compte (Horloge, Météo) n'ont pas de badge.
- Nom `tile-title` (16/800), compteurs « 3 actions · 2 réactions » 12/600 `text-secondary`.
