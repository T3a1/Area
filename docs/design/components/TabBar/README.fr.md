# TabBar

Navigation principale de l'appli : Workflows, Services, Historique, Paramètres.

- Zone de 96 de haut (marge 8 16 24) sur `paper` ; pilule de 64 de haut, `radius-full`, `surface`, marge 6, 4 colonnes égales, écart 4.
- Icônes seules, 22 px trait 2 (pas de libellé texte sur mobile). Onglet actif : pilule `ink` (rayon 26), icône blanche. Inactif : `icon-idle`.
- Chaque onglet a un libellé accessible et `aria-current="page"` quand il est actif.
- Web (**Proposition**) : même style de pilule en navigation haute ou latérale, libellés autorisés.
