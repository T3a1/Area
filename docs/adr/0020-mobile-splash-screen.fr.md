# 0020. Écran de lancement natif du mobile

- **Statut** : Accepté
- **Date** : 2026-12-14
- **Pourquoi cette décision mérite un ADR** : elle ajoute une dépendance native au client Android et change ce que l'utilisateur voit à chaque lancement.
- **Validation** : acceptée oralement par l'équipe le 2026-12-14.

## Contexte
Depuis Android 12, le système affiche toujours un écran de lancement : l'icône de l'application centrée sur un fond uni. Sans configuration, Expo affiche son image par défaut sur fond blanc, puis l'application affiche une roue de chargement pendant la lecture de la session enregistrée. La charte (`docs/design/`) place le logo AREA sur une tuile `ink`, et l'étape suivante (#221) joue une animation de démarrage qui doit commencer exactement là où l'écran de lancement s'arrête.

Contraintes du projet :
- L'APK est construit en local avec `npx expo prebuild` et Gradle, sans EAS (ADR-0004).
- Les changements natifs passent par `app.json` et des config plugins, jamais à la main dans `android/` (ADR-0004).

## Alternatives envisagées
- **Garder le défaut d'Expo** : aucun travail, mais un écran blanc avec l'image d'Expo, puis une roue : deux écrans qui ne sont pas les nôtres avant le premier vrai écran.
- **Modifier le thème Android à la main** : possible, mais `android/` est généré par `expo prebuild` et le changement serait perdu.

## Décision
**`expo-splash-screen`** dans `mobile/` uniquement, installé avec `npx expo install expo-splash-screen` pour que sa version suive le SDK Expo.

- Son config plugin règle l'écran de lancement : fond `ink`, le pont en couleurs (`assets/splash-icon.png`, même géométrie que le premier plan de l'icône adaptative).
- Le layout racine garde l'écran de lancement avec `preventAutoHideAsync()` jusqu'à la lecture de la session, puis le masque avec un court fondu.

## Conséquences
- ➕ La première image de l'application est la marque, sans flash blanc ni roue de chargement.
- ➕ L'application décide quand l'écran de lancement se termine : l'animation de démarrage (#221) peut prendre le relais.
- ➖ Un module natif de plus : l'APK doit être reconstruit (prebuild) et vérifié sur un appareil à chaque mise à jour.
- ➖ Si l'application n'appelle jamais `hide()`, l'écran de lancement reste : l'appel est à un seul endroit (`app/_layout.tsx`).
