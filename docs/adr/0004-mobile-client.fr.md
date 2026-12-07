# 0004. Technologie du client Android

- **Statut** : Accepté (révisé le 2026-12-07 : React Native avec Expo remplace la proposition Flutter du 2026-12-01)
- **Date** : 2026-12-07
- **Pourquoi cette décision mérite un registre** : la règle sur les frameworks multiplateformes décide des options autorisées, et le choix a changé deux fois (Compose, puis Flutter, puis React Native).

## Contexte
Voir [tech-selection-frontend.fr.md](../plan/tech-selection-frontend.fr.md#partie-b--client-android). Android uniquement, adresse du serveur configurable, OAuth sur mobile, WCAG AA, deux langues, APK construit dans Docker.

Règle sur les frameworks. Le sujet écrit ne contient aucune règle sur les frameworks multiplateformes : il déconseille fortement les frameworks full-stack (une seule base de code pour le client et le serveur) et autorise iOS en bonus. La règle donnée à l'équipe (#11, #35, #36) interdit **un framework qui construit à la fois le client web et le client mobile** : le web et le mobile doivent donc être deux bases de code séparées, sur deux frameworks différents. Notre lecture, validée par l'équipe : React (web, ADR-0005) et React Native (mobile) sont deux frameworks différents qui partagent le modèle de composants de React, mais ni leur moteur de rendu, ni leurs composants, ni leur build. La règle serait enfreinte par une base de code unique rendue sur les deux cibles (React Native for Web, Expo web, Ionic/Capacitor, Compose Multiplatform), et nous n'en utilisons aucune.

Trois candidats ont été testés en spike sur les mêmes cinq objectifs (`spikes/README.md`) ; les trois ont atteint toutes les étapes (`spikes/DISTANCE.md`) :
- **Kotlin + Compose** (#11) : aucun blocage technique, mais la courbe d'apprentissage la plus raide pour un premier projet Android.
- **React Native (Expo)** (#35) : 5 étapes sur 5 en 35 minutes environ, PKCE et `state` gérés par `expo-auth-session` et testés avec GitHub ; mais un APK debug ne contient pas le bundle JS (un APK autonome demande un build release) et les textes sont hors des ressources Android.
- **Flutter** (#36) : une seule page de 125 lignes, le code le plus facile à lire ; APK debug en une commande ; ni PKCE ni vérification de `state` dans le spike.

## Alternatives envisagées
- **Flutter** : proposé le 2026-12-01 (#45) pour son code le plus lisible ; écarté car il ajoute un quatrième langage (Dart) au projet, son spike n'avait ni PKCE ni vérification de `state`, et son SDK est lourd (~2 Go) dans l'image Docker.
- **Kotlin + Jetpack Compose** : natif et recommandé par Google ; écarté car la courbe d'apprentissage est bien plus raide pour l'équipe, pour le même résultat dans le spike.
- **Kotlin + Views (XML)** : pas testé en spike (#12) ; même courbe d'apprentissage native que Compose, avec un modèle d'interface plus verbeux.

## Décision
**React Native avec Expo** (TypeScript, cible Android uniquement, Expo web non activé). Bibliothèques validées dans le spike : `@react-native-async-storage/async-storage` pour l'adresse du serveur, `expo-localization` pour la langue, `expo-auth-session` + `expo-web-browser` pour OAuth (Custom Tab, PKCE et `state`), `expo-build-properties` pour les réglages natifs. Le dossier natif `android/` est généré par `expo prebuild` (Continuous Native Generation) : les changements natifs passent par `app.json` et les config plugins. L'APK est construit localement avec Gradle (`assembleRelease`) dans Docker, pas avec les builds cloud EAS. Le client de l'API est généré depuis la description OpenAPI (générateur TypeScript, choisi au MVP).

La matrice de décision ([tech-selection-frontend.fr.md B.3](../plan/tech-selection-frontend.fr.md#partie-b--client-android)) donne 68/85 à Compose, 67/85 à Flutter et 65/85 à React Native. React Native est retenu malgré le total le plus bas car l'équipe privilégie ce que la matrice pèse le moins : TypeScript partout (serveur ADR-0002, web ADR-0005, mobile), outillage et relectures partagés entre les trois bases de code, et le meilleur résultat OAuth des spikes. Ses deux notes faibles (M4 i18n, M7 build Docker) sont du travail de mise en place avec une solution connue, pas des limites (B.4).

## Conséquences
- ➕ Un seul langage (TypeScript) pour le serveur et les deux clients : tout le monde peut relire n'importe quelle PR, et les clients de l'API sont générés par le même type d'outil.
- ➕ PKCE et `state` fonctionnent directement avec `expo-auth-session`.
- ➕ Courbe d'apprentissage rapide pour le développeur mobile (5 étapes sur 5 en ~35 min) ; iOS possible plus tard avec le même code (bonus).
- ➖ L'APK autonome demande un build release (`assembleRelease`, ~3 min, avec notre propre clé de signature) car un APK debug n'embarque pas le bundle JS ; le service Docker de l'APK doit le faire.
- ➖ Les builds release bloquent le HTTP en clair : l'app réelle utilise HTTPS, ou une network security config limitée aux adresses locales pour la démo.
- ➖ Les textes sont dans des tables TypeScript, pas dans les ressources Android ; accepté ; les clés manquantes entre langues doivent être détectées par un test.
- ➖ Pas natif : l'accessibilité passe par les props React Native (`accessibilityRole`, `accessibilityState`…) ; vérifier TalkBack sur chaque écran.
- ➖ Build natif lourd (React Native, Hermes et modules Expo en C++) ; limiter les ABI à `arm64-v8a,x86_64` en CI et dans Docker.
- ➖ La règle sur les frameworks est notre lecture, pas une règle écrite : si l'équipe pédagogique considère React et React Native comme le même framework, cette décision doit être rouverte. Les deux bases de code restent strictement séparées (aucun paquet d'interface partagé) pour que la frontière reste visible.
