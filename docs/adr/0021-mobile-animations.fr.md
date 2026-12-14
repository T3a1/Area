# 0021. Animations du mobile

- **Statut** : Accepté
- **Date** : 2026-12-14
- **Pourquoi cette décision mérite un ADR** : elle ajoute une dépendance native au client Android, et toutes les futures animations de l'application l'utiliseront.
- **Validation** : acceptée oralement par l'équipe le 2026-12-14.

## Contexte
L'application joue une animation de marque au lancement (#221) : les blocs du pont bougent l'un après l'autre, une bande de lumière parcourt l'arche, le pont se décale pour laisser place au logotype, puis un rideau `ink` se lève sur le premier écran. Une quinzaine de valeurs changent en même temps pendant deux secondes, pendant que l'application lit la session enregistrée et dessine son premier écran. Si l'animation tourne sur le thread JavaScript, ce travail la fait saccader.

Contraintes du projet :
- L'APK est construit en local avec `npx expo prebuild` et Gradle, sans EAS (ADR-0004).
- Les tests de composants tournent avec Jest et React Native Testing Library (ADR-0012).
- Le logo est dessiné avec `react-native-svg` (ADR-0019) : la bande de lumière anime une propriété SVG.

## Alternatives envisagées
- **L'API `Animated` de React Native** (aucune dépendance) : le driver natif sort `transform` et `opacity` du thread JS, mais pas les propriétés SVG ni les rayons d'angle ; elles tourneraient sur le thread JS, au moment le plus chargé du lancement.
- **Lottie** (`lottie-react-native`) : joue une animation faite dans After Effects ; il faut un outil de motion design et un fichier exporté que personne dans l'équipe ne sait modifier, et les formes ne viendraient plus des SVG de la charte.

## Décision
**`react-native-reanimated`** (avec son pair `react-native-worklets`) dans `mobile/` uniquement, installé avec `npx expo install` pour que les versions suivent le SDK Expo.

- Les animations tournent sur le thread UI (`useSharedValue`, `useAnimatedStyle`, `useAnimatedProps`).
- Elles suivent le réglage système « Supprimer les animations » (`useReducedMotion`).
- Jest utilise le resolver de la bibliothèque et `setUpTests()` (`package.json`, `jest.setup.ts`).

## Conséquences
- ➕ Des animations fluides même quand le thread JS est occupé, propriétés SVG comprises.
- ➕ Ressorts et chronologies (`withSpring`, `withDelay`, `withSequence`) sans code de minutage écrit à la main.
- ➕ Le preset Babel d'Expo inclut déjà son plugin : aucune configuration de build.
- ➖ Deux modules natifs de plus : l'APK doit être reconstruit (prebuild) et vérifié sur un appareil à chaque mise à jour.
- ➖ Le code des callbacks d'animation tourne sur un autre thread : appeler du JS depuis là demande `scheduleOnRN`.
