# 0004. Technologie du client Android

- **Statut** : Proposé (révisé le 2026-12-01 après les spikes mobile : Flutter remplace Kotlin + Compose)
- **Date** : 2026-12-01
- **Pourquoi cette décision mérite un registre** : la règle de l'école sur les frameworks multiplateformes décide des options autorisées, et les spikes mobile ont changé le choix provisoire.

## Contexte
Voir [tech-selection-frontend.fr.md](../plan/tech-selection-frontend.fr.md). Android uniquement, adresse du serveur configurable, OAuth sur mobile, WCAG AA, deux langues, APK construit dans Docker.

Règle de l'école, telle qu'énoncée dans #35 et #36 : un framework qui construit à la fois le client web et le client mobile est interdit ; le web et le mobile doivent donc utiliser des frameworks **différents**. Flutter et React Native sont autorisés pour le mobile tant que le client web ne les utilise pas. Le client web est en React ou en Svelte (ADR-0005), donc Flutter est autorisé ; React Native serait limite si le web est en React. **À confirmer par l'équipe, voir #11.**

Trois candidats ont été testés en spike sur les mêmes cinq objectifs (`spikes/README.md`) ; les trois ont atteint toutes les étapes (`spikes/DISTANCE.md`) :
- **Kotlin + Compose** (#11) : aucun blocage technique, mais la courbe d'apprentissage la plus raide pour un premier projet Android.
- **React Native (Expo)** (#35) : simple, mais un APK debug ne contient pas le bundle JS (un APK autonome demande un build release) et les textes sont hors des ressources Android.
- **Flutter** (#36) : une seule page de 125 lignes, le code le plus facile à lire ; APK debug en une commande.

## Alternatives envisagées
- **Kotlin + Jetpack Compose** : natif et recommandé par Google ; écarté car la courbe d'apprentissage est bien plus raide pour l'équipe, pour le même résultat dans le spike.
- **React Native (Expo)** : rapide à écrire ; écarté car l'APK autonome demande un build release, il ajoute une couche JS au-dessus de Gradle, et il est limite au regard de la règle de l'école si le web est en React.
- **Kotlin + Views (XML)** : pas testé en spike (#12) ; même courbe d'apprentissage native que Compose, avec un modèle d'interface plus verbeux.

## Décision
**Flutter** (Dart, Material 3). Paquets validés dans le spike : `shared_preferences` pour l'adresse du serveur, `http` pour l'API, `flutter_web_auth_2` pour la redirection OAuth (Custom Tab + deep link `area-spike://`), la localisation Flutter pour l'anglais et le français. Le client de l'API est généré depuis la description OpenAPI (générateur à choisir au MVP).

La matrice de décision ([tech-selection-frontend.fr.md B.3](../plan/tech-selection-frontend.fr.md#partie-b--client-android)) donne 68/85 à Compose et 67/85 à Flutter (67/80 et 62/80 sans le bonus iOS). Flutter est retenu car sa note la plus basse (OAuth : ni PKCE ni vérification de `state` dans le spike) est du travail que l'on peut ajouter, alors que la note la plus basse de Compose (courbe d'apprentissage) est un coût durable pour un seul développeur mobile qui débute sur Android (B.4).

## Conséquences
- ➕ Code facile à lire et à écrire ; hot reload ; une commande pour l'APK debug (`flutter build apk --debug`).
- ➕ iOS devient possible plus tard avec le même code (bonus).
- ➖ Pas natif : le comportement de la plateforme (accessibilité, deep links) passe par des plugins ; vérifier TalkBack tôt.
- ➖ Le spike n'a utilisé ni PKCE ni la vérification de `state` : les deux doivent être ajoutés pour le vrai flux OAuth (un schéma personnalisé peut être revendiqué par une autre app).
- ➖ Outillage lourd : SDK Flutter ~2 Go plus les caches Gradle, y compris dans l'image Docker qui construit l'APK.
- ➖ Logique de présentation dupliquée avec le client web ; accepté, toutes les règles restent sur le serveur.
