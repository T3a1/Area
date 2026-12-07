# Choix technologique : front-end (web + mobile)

> 🇬🇧 [tech-selection-frontend.md](tech-selection-frontend.md) · État : **Décidé (2026-12-07) : React pour le web, React Native avec Expo pour le mobile** · Responsables : Romane (web), Thomas (mobile)

## 0. Contraintes communes aux deux choix

- Les clients ne gèrent que la présentation et l'interaction ; **toutes les règles métier sont sur le serveur**. Les deux clients consomment le même contrat OpenAPI.
- **Règle sur les frameworks (donnée à l'équipe, absente du sujet écrit) : aucun framework unique qui construit à la fois le client web et le client mobile** (une seule base de code sur les deux cibles : React Native for Web, Expo web, Ionic/Capacitor, Kotlin/Compose Multiplatform…). Web et mobile sont deux bases de code séparées, sur deux frameworks différents. Notre lecture : React (web) et React Native (mobile) sont deux frameworks différents (#11, ADR [0004](../adr/0004-mobile-client.fr.md)).
- Pas de framework web full-stack (Next.js, Nuxt, SvelteKit en mode SSR…) : le client web est une **application monopage (SPA)** servie en fichiers statiques.
- **WCAG 2.x niveau AA** sur les deux clients, avec un rapport d'audit commité.
- **Au moins deux langues** sur tout le parcours principal (inscription → création d'un AREA).
- Le **builder** (édition des nœuds et du mapping de données) est **uniquement web**. Le mobile liste les workflows, les active/désactive et montre leurs exécutions.
- Le mobile cible **Android**, avec une adresse de serveur configurable, et doit être constructible en APK installable dans la stack Docker Compose.

---

## Partie A : client web

### A.1 Candidats

| Candidat | Pourquoi il est sur la liste |
|---|---|
| **React + Vite + TypeScript** | Plus grand écosystème ; **React Flow** (xyflow) pour un builder en graphe ; **React Aria** / Radix pour des composants accessibles ; `react-i18next` ; tests mûrs (Testing Library, Playwright). |
| **Svelte 5 + Vite + TypeScript** (SPA, sans SSR SvelteKit) | Un membre a déjà fait du Svelte ; moins de boilerplate, bundles légers ; **Svelte Flow** (même équipe xyflow) ; `svelte-i18n` ; avertissements d'accessibilité intégrés au compilateur. |
| **Vue 3 + Vite + TypeScript** | Courbe d'apprentissage douce, Vue Flow pour les graphes, `vue-i18n` ; bon compromis. |

Angular a été envisagé mais écarté pour ce projet : lourd pour un projet de 4 personnes sur 8 semaines où une seule personne travaille à plein temps sur le web.

### A.2 Critères

Poids : **3** = peut faire échouer le projet, **2** = coût ou risque important, **1** = appréciable.

Règles : tous les candidats d'une couche sont notés sur les mêmes critères. Chaque mesure indique d'où vient la preuve : **Étape n du spike** = un objectif de la couche dans [`spikes/README.fr.md`](../../spikes/README.fr.md#objectifs-par-couche), atteint dans la timebox ; **Vérif. documentaire** = une vérification hors timebox (documentation, notes de version, historique CVE), faite de la même façon pour chaque candidat.

| # | Critère | Poids | Mesure |
|---|---|---|---|
| W1 | Faisabilité du builder (édition en graphe/liste, UI de mapping de données) | 3 | Étape 2 du spike : graphe de 3 nœuds modifiable |
| W2 | Accessibilité (WCAG AA, édition au clavier seul, ARIA) | 3 | Étapes 2 (clavier seul) et 4 (score axe/Lighthouse) du spike |
| W3 | Internationalisation | 2 | Étape 3 du spike : changement de langue à la volée |
| W4 | Sécurité (échappement XSS par défaut, pas d'`eval`, compatibilité CSP, nombre de dépendances) | 2 | Vérif. documentaire : échappement par défaut, besoin de `dangerouslySetInnerHTML`/`{@html}`, `npm audit` |
| W5 | Génération du client OpenAPI (appels typés) | 2 | Vérif. documentaire : openapi-typescript / orval fonctionne directement |
| W6 | Compétences de l'équipe et workflow design (Romane) | 2 | Spike : aisance de Romane + journal du chrono |
| W7 | Outillage de test | 1 | Vérif. documentaire : test de composant + E2E écrit |

### A.3 Comparaison (provisoire)

| Critère (poids) | React | Svelte | Vue |
|---|---|---|---|
| W1 Builder (3) | 5 | 4 | 4 |
| W2 Accessibilité (3) | 5 | 4 | 4 |
| W3 i18n (2) | 5 | 4 | 5 |
| W4 Sécurité (2) | 4 | 4 | 4 |
| W5 Client OpenAPI (2) | 5 | 5 | 5 |
| W6 Compétences (2) | _Romane_ | _Romane_ | _Romane_ |
| W7 Tests (1) | 5 | 4 | 4 |
| **Total pondéré hors W6 (max 65)** | **63** | **54** | **56** |

Lecture : React mène grâce à son écosystème (builder et composants accessibles), Svelte a l'expérience d'un membre et la simplicité. **W6 est décisif et doit être noté par Romane après le spike.**

### A.4 Décision

**React + Vite** (SPA, TypeScript strict) avec React Flow pour le builder et `react-i18next`. Les deux spikes web (#9 React, #10 Svelte) ont atteint les trois étapes à risque avec 0 violation axe et le même type de défauts de bibliothèque ; le choix repose donc sur la matrice (React devant, 63 contre 54 hors W6), l'écosystème plus large pour le builder et le modèle de composants partagé avec le client mobile. Choix communs : Vite, TypeScript strict, client API généré depuis la description OpenAPI, Playwright pour l'E2E, axe-core en CI. Voir l'ADR [0005](../adr/0005-web-client.fr.md).

---

## Partie B : client Android

### B.1 Candidats

| Candidat | Pourquoi il est sur la liste |
|---|---|
| **Kotlin + Jetpack Compose** | Toolkit UI moderne recommandé par Google ; déclaratif (proche mentalement des frameworks web) ; accessibilité via `semantics` ; Material 3 ; très bon outillage. Spike #11. |
| **Kotlin + Android Views (XML)** | Le toolkit historique ; énormément de documentation ; très stable. Pas de spike (#12). |
| **Java + Android Views** | Langage que certains membres connaissent peut-être de l'école ; même toolkit que ci-dessus. Pas de spike. |
| **React Native (Expo)** | Une base de code JS/TypeScript au-dessus du projet Android natif ; grand écosystème. Spike #35. |
| **Flutter** | Dart et son propre moteur de rendu ; widgets déclaratifs ; hot reload ; iOS possible plus tard. Spike #36. |

Règle sur les frameworks : un framework qui construit à la fois le client web et le client mobile est interdit ; le web et le mobile doivent donc utiliser des frameworks différents (voir la section 0 et l'ADR [0004](../adr/0004-mobile-client.fr.md)). Flutter et React Native sont autorisés pour le mobile ; avec un client web en React, React Native reste autorisé selon notre lecture, car les deux bases de code ne partagent ni moteur de rendu, ni composants, ni build. Ionic/Capacitor et Compose Multiplatform restent exclus (une seule base de code pour le web et le mobile).

### B.2 Critères

Mêmes poids et règles qu'en [A.2](#a2-critères).

| # | Critère | Poids | Mesure |
|---|---|---|---|
| M1 | Accessibilité (TalkBack, taille des cibles tactiles, contraste, taille de police) | 3 | Étapes 1–2 du spike : écrans construits ; vérif. documentaire : support d'accessibilité de la plateforme (pas d'audit TalkBack dans les spikes) |
| M2 | Productivité pour les écrans liste/détail/réglages | 3 | Étapes 1–2 du spike : écrans de réglages et de résultat construits dans la timebox (écrans liste/détail : vérif. documentaire) |
| M3 | OAuth / OIDC sur mobile (Custom Tabs, deep links, PKCE, `state`) | 3 | Étape 4 du spike |
| M4 | i18n | 2 | Étape 3 du spike : ressources de textes de la plateforme ou équivalent, par langue |
| M5 | Client API depuis l'OpenAPI (openapi-generator ou équivalent) | 2 | Vérif. documentaire : un générateur existe pour le langage |
| M6 | Courbe d'apprentissage pour Thomas | 2 | Spike : journal du chrono et verdict |
| M7 | Build sans interface dans Docker (APK) | 1 | Étape 5 du spike ; vérif. documentaire : build en ligne de commande dans un conteneur |
| M8 | iOS avec le même code (bonus du sujet) | 1 | Vérif. documentaire : le framework cible iOS. Ajouté après les spikes. |

### B.3 Comparaison (après les spikes)

Seuls les trois candidats testés en spike sont notés (`spikes/DISTANCE.md`, chaque `SPIKE.md`). Kotlin + Views et Java + Views n'ont pas eu de spike (#12) et ne sont donc pas notés : ils utilisent le même outillage Android natif que Compose, avec un modèle d'interface plus verbeux. Notes individuelles de l'équipe : #19.

| Critère (poids) | Kotlin + Compose | React Native (Expo) | Flutter |
|---|---|---|---|
| M1 Accessibilité (3) | 4 | 3 | 3 |
| M2 Productivité (3) | 4 | 4 | 5 |
| M3 OAuth (3) | 5 | 5 | 3 |
| M4 i18n (2) | 5 | 3 | 4 |
| M5 Client OpenAPI (2) | 5 | 4 | 4 |
| M6 Courbe d'apprentissage (2) | 2 | 4 | 5 |
| M7 Build Docker (1) | 4 | 2 | 3 |
| M8 Bonus iOS (1) | 1 | 5 | 5 |
| **Total pondéré (max 85)** | **68** | **65** | **67** |
| *Total sans M8 (max 80)* | *67* | *60* | *62* |

Pourquoi ces notes : Compose a utilisé AppAuth avec PKCE et les ressources de textes Android, mais sa courbe d'apprentissage a été la plus raide (verdict de #11). `expo-auth-session` (React Native) gère PKCE et `state`, mais les textes sont dans des tables JS et un APK autonome demande un build release. Flutter a donné le code le plus court et le plus lisible (une page, 125 lignes) et l'apprentissage le plus facile, mais son spike n'a utilisé ni PKCE ni la vérification de `state`, et son SDK est lourd (~2 Go). Flutter et React Native peuvent aussi produire une app iOS avec le même code (M8).

### B.4 Décision

**React Native avec Expo** (TypeScript, cible Android uniquement, Expo web non activé), `@react-native-async-storage/async-storage` pour l'adresse du serveur, un client TypeScript généré depuis la description OpenAPI, `expo-auth-session` + `expo-web-browser` pour OAuth (PKCE et `state`), `expo-localization` avec une table de textes par langue (anglais, français). L'APK est construit avec Gradle (`assembleRelease`) dans Docker, pas avec EAS. Voir l'ADR [0004](../adr/0004-mobile-client.fr.md).

Pourquoi React Native alors qu'il a le total le plus bas (65, contre 68 pour Compose et 67 pour Flutter) : les trois candidats testés ont atteint toutes les étapes, donc l'écart ne vient que de notes que l'équipe peut combler. Les notes faibles de React Native (M4 textes hors des ressources Android, M7 build release nécessaire pour un APK autonome) sont du travail de mise en place avec une solution connue. En échange, tout le projet utilise un seul langage (TypeScript) pour le serveur, le web et le mobile, donc chaque membre peut relire n'importe quelle PR, et React Native a eu le meilleur résultat OAuth des spikes (PKCE et `state` gérés par la bibliothèque, testés avec GitHub). Flutter, proposé le 2026-12-01, ajouterait Dart comme quatrième langage.

Coûts acceptés :
- APK autonome uniquement via un build release (`assembleRelease`, ~3 min) avec notre propre clé de signature ; les builds release bloquent le HTTP en clair.
- Textes dans des tables TypeScript, pas dans les ressources Android ; clés manquantes entre langues détectées par un test.
- Pas natif : l'accessibilité passe par les props React Native ; TalkBack vérifié sur chaque écran.
- Build natif lourd (C++ pour React Native, Hermes, modules Expo) ; ABI limitées à `arm64-v8a,x86_64`.
- La règle sur les frameworks est notre lecture (section 0) : décision rouverte si l'équipe pédagogique considère React et React Native comme le même framework.

Voir les ADR [0004](../adr/0004-mobile-client.fr.md) et [0005](../adr/0005-web-client.fr.md).
