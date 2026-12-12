# Chip

Puces de filtre dans une `tablist` (Services, Historique) et sélecteur segmenté (Langue).

- Puce : 40 de haut, marge 0 16, `radius-2xl` (20), `label` 14/700. Sélectionnée : fond `ink`, texte `paper`. Inactive : fond `surface`, texte `ink`.
- Segmenté : piste blanche (`radius-m`, marge 3), options de 38 de haut, rayon 11, 13/700, sélection `ink`.
- Exposer l'état (`aria-selected` / `accessibilityState.selected`).
