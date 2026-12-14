# 0022. Police du mobile : Manrope

- **Statut** : Accepté
- **Date** : 2026-12-14
- **Pourquoi cette décision mérite un ADR** : elle ajoute deux dépendances au client Android et change la façon dont chaque texte de l'application est dessiné.
- **Validation** : acceptée oralement par l'équipe le 2026-12-14.

## Contexte
La charte (`docs/design/README.fr.md`, Typographie) fixe **Manrope** pour les deux clients, avec les graisses 400, 600, 700 et 800 utilisées par les styles de texte, et indique que l'application Android l'embarque avec `expo-font` une fois un ADR accepté. Jusqu'ici l'application utilisait la police du système (Roboto sur la plupart des téléphones).

Contraintes du projet :
- L'APK est construit en local avec `npx expo prebuild` et Gradle, sans EAS (ADR-0004) ; il doit fonctionner hors ligne.
- Les changements natifs passent par `app.json` et des config plugins (ADR-0004).
- Les tailles restent en `sp` et suivent la taille de texte du système.
- React Native n'a pas de police par défaut pour toute l'application : chaque style de texte nomme sa famille.

## Alternatives envisagées
- **Garder la police du système** : aucun travail, mais l'application ne ressemble ni aux maquettes ni au client web.
- **Charger la police à l'exécution** (`useFonts`) : le premier écran attendrait les fichiers ou clignoterait avec la police du système, et cela ne s'accorde pas avec l'écran de lancement natif et l'animation de démarrage (#220, #221).
- **Copier les fichiers TTF dans `mobile/assets/fonts/`** : fonctionne, mais les fichiers ne sont pas versionnés avec une licence et une source amont.

## Décision
- **`expo-font`** (config plugin) et **`@expo-google-fonts/manrope`** (les fichiers de police, OFL-1.1), installés avec `npx expo install`.
- Le plugin embarque les quatre fichiers au build sous la forme d'une **famille de polices Android** nommée `Manrope` (une ressource de police XML) : `fontWeight` choisit le bon fichier.
- `fontFamily` dans `src/theme.ts` ; chaque style de texte le définit à côté de son `fontSize`.
- Un test (`src/fontFamily.test.ts`) échoue si un style avec un `fontSize` n'a pas de `fontFamily`.

## Conséquences
- ➕ L'application utilise la police de la marque, hors ligne, dès la première image.
- ➕ Les tokens de graisse existants (`fontWeight.regular` à `fontWeight.heavy`) continuent de fonctionner.
- ➕ Le test repère les styles de texte ajoutés plus tard sans la famille.
- ➖ Environ 400 Ko de plus dans l'APK (quatre fichiers TTF).
- ➖ Un nouveau style de texte doit penser à `fontFamily` (le test le rappelle).
- ➖ Le texte est un peu plus large qu'en Roboto : les écrans doivent être vérifiés avec de grandes tailles de texte système.
