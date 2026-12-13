# 0019. Icônes vectorielles du mobile

- **Statut** : Accepté
- **Date** : 2026-12-13
- **Pourquoi cette décision mérite un ADR** : elle ajoute une dépendance native au client Android, et chaque icône de l'application sera dessinée avec.

## Contexte
Les maquettes Blocs dessinent chaque icône en SVG sur une grille de 24 unités (barre d'onglets, chevrons, icônes des services et de l'historique, logo « le pont »). React Native ne sait pas afficher de SVG tout seul. Pour la barre d'onglets (M24c, #186), nous avons d'abord dessiné l'icône des workflows et l'engrenage à 8 dents avec des `View` positionnées : environ 130 lignes pour deux icônes, un contour d'engrenage seulement approché (dents pleines, trou découpé dans la couleur du fond), et chaque icône suivante (Services #90, Historique #93, chevrons) demanderait le même travail à la main.

Contraintes du projet :
- L'APK est construit en local avec `npx expo prebuild` et Gradle, sans EAS (ADR-0004).
- Android d'abord ; aucun code d'interface partagé avec `web/` (ADR-0004).
- Les tests de composants tournent avec Jest et React Native Testing Library (ADR-0012).

## Alternatives étudiées
- **Formes dessinées avec des `View`** (sans dépendance) : suffisant pour des traits et des cercles simples, mais chaque icône est une géométrie calculée à la main, les courbes et les formes en contour ne peuvent pas être exactes, et le code est long et difficile à relire.
- **Une image PNG par icône et par état** : exact, mais un fichier par icône, par couleur et par densité d'écran, des couleurs qui ne suivent pas le thème, et des icônes floues une fois agrandies.
- **Une police d'icônes (par ex. `@expo/vector-icons`)** : beaucoup d'icônes prêtes, mais pas celles des maquettes (l'engrenage symétrique, l'icône des workflows), et une police entière pour quelques icônes.

## Décision
**`react-native-svg`**, dans `mobile/` uniquement, installé avec `npx expo install react-native-svg` pour que sa version corresponde au SDK Expo.

- Les icônes sont des composants React dans `mobile/src/components/` qui recopient les tracés SVG des maquettes (`<Svg viewBox="0 0 24 24">`, `<Path d="…">`), avec la couleur passée en propriété.
- Elle ne sert qu'aux icônes et aux petites illustrations, pas aux graphiques ni aux animations.

## Conséquences
- ➕ Les SVG des maquettes sont recopiés tels quels : formes exactes, code court (les icônes des onglets passent d'environ 130 à environ 50 lignes).
- ➕ Les icônes s'agrandissent sans flou et prennent n'importe quelle couleur du thème.
- ➕ Fonctionne avec `expo prebuild` sans config plugin ; Jest l'affiche grâce au preset `jest-expo`.
- ➖ Un module natif de plus : l'APK doit être reconstruit (prebuild) et vérifié sur un téléphone après chaque mise à jour.
- ➖ Un APK et un bundle JS un peu plus gros.
