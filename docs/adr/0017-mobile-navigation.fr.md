# 0017. Navigation du mobile

- **Statut** : Accepté
- **Date** : 2026-12-12
- **Pourquoi cette décision mérite un ADR** : chaque écran mobile est atteint par la bibliothèque de navigation ; en changer plus tard oblige à reprendre chaque écran, chaque lien et chaque garde d'authentification.

## Contexte
L'ADR-0004 a choisi React Native avec Expo pour le client Android sans nommer de bibliothèque de navigation. M22a (#88) ajoute le premier parcours à plusieurs écrans (adresse du serveur, connexion, inscription, « vérifiez votre boîte mail », accueil). Les issues mobiles suivantes ajoutent une barre d'onglets (workflows, services, historique, paramètres) avec des écrans de détail au-dessus de chaque onglet (M23, M24), et la connexion Google revient dans l'application par un lien (M22b, #89).

Contraintes du projet :
- Android d'abord ; le bouton retour d'Android doit suivre l'historique des écrans.
- Des écrans accessibles seulement une fois connecté, et un retour à la connexion quand la session se termine.
- Un seul développeur mobile et le MVP le 14/12 : peu de mise en place, et les écrans déjà écrits (`src/screens/`) ne doivent pas changer.
- L'APK est construit en local avec `npx expo prebuild` et Gradle (ADR-0004) : la bibliothèque doit fonctionner avec le prebuild et les config plugins, sans EAS.

## Alternatives étudiées
- **Navigation écrite à la main (un `switch` sur un état dans `App.tsx`)** : suffisante pour les 6 écrans de M22a, sans nouvelle dépendance. Écartée car la barre d'onglets et les écrans de détail des issues suivantes nous obligeraient à refaire nous-mêmes l'historique, le bouton retour d'Android et l'état des onglets.
- **React Navigation 7 (utilisée directement)** : la bibliothèque de référence, sur laquelle Expo Router est construit. Écartée car chaque écran et chaque lien doivent être déclarés à la main dans un navigateur ; Expo Router fournit les mêmes navigateurs avec un fichier par route et gère les liens qui ouvrent l'application.

## Décision
**Expo Router** (`expo-router`, avec ses dépendances `react-native-screens`, `react-native-safe-area-context`, `expo-linking`, `expo-constants`), dans `mobile/` uniquement.

- Les routes sont dans `mobile/app/`, un fichier par écran. Les fichiers de route restent minces : ils lisent la session et les paramètres d'URL, puis affichent un écran de `src/screens/` et branchent ses callbacks sur `router`.
- Les écrans n'importent jamais `expo-router` : ils restent testables seuls.
- L'accès est décidé dans `app/_layout.tsx` avec `Stack.Protected` : le groupe d'accueil demande une session, les écrans de connexion demandent une adresse de serveur et pas de session, l'écran du serveur est toujours accessible.
- La session, l'adresse du serveur et le client API sont partagés par un contexte React (`src/auth/SessionContext.tsx`).
- Le schéma d'URL est `area` (`app.json`) ; il servira à la redirection de la connexion Google.
- Les versions sont installées avec `npx expo install`, pour correspondre au SDK Expo.

## Conséquences
- ➕ L'historique, le bouton retour d'Android, les transitions et les onglets viennent de la bibliothèque.
- ➕ Chaque nouvel écran des issues suivantes est un fichier dans `app/`.
- ➕ La navigation est testée sur les vraies routes avec `renderRouter` de `expo-router/testing-library`.
- ➖ Quatre dépendances natives de plus : l'APK doit être reconstruit (prebuild) et vérifié sur un téléphone.
- ➖ Le nom du fichier est l'URL : renommer un fichier change la route, et les liens ne sont pas vérifiés par `tsc` (les routes typées ne sont pas activées pour l'instant).
- ➖ Une deuxième façon de penser la navigation dans l'équipe : le client web utilise TanStack Router avec des routes déclarées dans le code (ADR-0013). Nous l'acceptons car aucun code d'interface n'est partagé entre les clients (ADR-0004).
