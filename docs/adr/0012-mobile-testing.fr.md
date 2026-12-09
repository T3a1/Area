# 0012. Outils de test du mobile

- **Statut** : Proposé
- **Date** : 2026-12-09
- **Pourquoi cette décision mérite un registre** : chaque tâche mobile à partir de M21 a besoin de tests (définition de « terminé »), et le lanceur de tests ajoute des dépendances de dev et une configuration dont tout le code mobile futur dépend.

## Contexte
L'ADR-0004 a choisi React Native avec Expo (SDK 58, React 19.3, React Native 0.88, TypeScript 6), mais aucun outil de test. `mobile/` n'a pas encore de lanceur de tests. La première tâche mobile (#86, M21a : écran de l'adresse du serveur) attend ce choix.

Ce que les tests doivent couvrir pour le MVP (14/12) et le rendu final (18/01) :
- la logique TypeScript simple : validation de l'adresse du serveur, tables i18n (les règles du rôle exigent un test qui repère les clés manquantes dans une langue) ;
- les écrans : saisir dans un champ, appuyer sur un bouton, voir une erreur ou un résultat, comme le fait un utilisateur ;
- les appels aux modules natifs (AsyncStorage, `expo-auth-session`) remplacés par des mocks.

Contraintes :
- Tourne sur une machine de développement et en CI (`.github/workflows/ci.yml` lance déjà le script `test` de chaque composant modifié), sans émulateur ni appareil.
- Un seul développeur mobile, qui n'a jamais fait d'application Android : l'installation doit être petite et bien documentée.
- Aucun service cloud EAS.

Preuves (2026-12-09, #146) : une copie de `mobile/` avec un écran (un champ texte, un bouton « Save », une vérification de `http(s)://`, une écriture dans AsyncStorage) et deux tests (une adresse invalide affiche une erreur, une adresse valide est enregistrée).

| | `jest-expo` 58.0.16 + Jest 30.5 + `@testing-library/react-native` 14.1 | Vitest 5.1 + `@testing-library/react-native` 14.1 |
|---|---|---|
| Installation | `npx expo install jest-expo jest @types/jest @testing-library/react-native` (versions alignées sur le SDK 58) | `npm i -D vitest` |
| Configuration | `"jest": { "preset": "jest-expo" }` dans `package.json`, un fichier de setup pour le mock d'AsyncStorage | `vitest.config.mts` |
| Résultat | les 2 tests passent en 4 s environ | échoue avant le premier test : `SyntaxError: Unexpected token 'typeof'` (React Native publie du code source Flow, que Vitest ne transforme pas) |
| `tsc --noEmit` | passe après ajout de `"types": ["jest"]` dans `tsconfig.json` (TypeScript 6 ne charge plus tous les paquets `@types` par défaut) | non atteint |
| Licence | MIT | MIT |

## Alternatives envisagées
- **Vitest** : le serveur l'utilise déjà (`server/package.json`), donc un seul lanceur de tests pour tout le dépôt serait plus simple à relire. Écarté pour ce projet : React Native ne tourne pas sous Vitest sans transformations supplémentaires et sans mocks des modules natifs qu'Expo ne maintient pas ; notre test a échoué dès le premier `import`. Cela coûterait des jours que nous n'avons pas avant le 14/12.
- **Jest avec le preset React Native seul** (`@react-native/jest-preset`) : la base de `jest-expo`. Écarté car il faudrait mocker chaque module Expo à la main ; `jest-expo` le fait déjà.
- **Tests de bout en bout sur émulateur (Maestro, Detox)** : ils testent le vrai APK, mais demandent un émulateur Android en CI et sont lents. Inutiles pour le MVP ; la question peut être rouverte pour M27 (workflow MVP de bout en bout) si les tests de composants ne suffisent pas.

## Décision
Le client mobile est testé avec **Jest** via le preset **`jest-expo`**, et les écrans sont testés avec **`@testing-library/react-native`** (RNTL).

- Dépendances de dev installées avec `npx expo install`, pour que leurs versions suivent le SDK Expo : `jest-expo`, `jest`, `@types/jest`, `@testing-library/react-native`.
- `package.json` : `"test": "jest"` et `"jest": { "preset": "jest-expo", "setupFiles": ["./jest.setup.ts"] }`.
- `jest.setup.ts` contient les mocks des modules natifs (par exemple le mock officiel d'AsyncStorage).
- `tsconfig.json` : `"types": ["jest"]`.
- Les fichiers de test sont rangés à côté du fichier testé : `serverAddress.ts` et `serverAddress.test.ts`.
- Les écrans sont testés comme un utilisateur les voit : trouver les éléments par libellé accessible, rôle ou texte (`getByLabelText`, `getByRole`), agir avec `userEvent`, vérifier ce qui est à l'écran. Pas de tests de snapshot.

## Conséquences
- ➕ L'installation officielle d'Expo : un preset, des modules Expo déjà mockés, des versions tenues à jour par `npx expo install`.
- ➕ Tourne en quelques secondes sur un portable et dans le job de CI existant, sans émulateur.
- ➕ Les tests qui cherchent des libellés et des rôles accessibles vérifient aussi une partie de notre travail d'accessibilité (WCAG AA, ADR-0004).
- ➖ Deux lanceurs de tests dans le dépôt : Vitest sur le serveur, Jest sur le mobile. Leurs API sont presque identiques (`describe`, `test`, `expect`), mais les configurations et les mocks diffèrent.
- ➖ RNTL 14 rend `render` asynchrone (`await render(...)`), et beaucoup d'exemples en ligne sont écrits pour des versions plus anciennes ; nous suivons la documentation de RNTL 14.
- ➖ Ces tests tournent dans Node, pas sur Android : ils ne repèrent pas les problèmes de build natif ou d'appareil (par exemple le HTTP en clair bloqué en release). L'APK release doit toujours être vérifié sur un appareil avant chaque jalon.
