# 0018. Connexion Google (OIDC) pilotée par le serveur

- **Statut** : Proposé
- **Date** : 2026-12-13
- **Pourquoi cette décision mérite un ADR** : c'est un contrat public utilisé par les clients web et Android, et elle décide qui peut reprendre un compte existant.

## Contexte
#62 ajoute « Se connecter avec Google » pour le web et Android (#89 attend `expo-auth-session`, PKCE et `state`, ADR-0004). L'ADR-0016 impose d'aboutir à la même ligne `sessions` qu'une connexion par mot de passe, sans dire comment. L'adresse du serveur est choisie par l'utilisateur de l'application : un client ne peut donc pas embarquer de secret Google ni de configuration propre à un serveur.

## Alternatives étudiées
- **Le client parle à Google et envoie l'ID token au serveur** : écarté : un client OAuth par plateforme (celui d'Android est lié au certificat de signature), et le serveur doit vérifier les signatures avec les clés de Google.
- **`openid-client` ou Passport** : maintenus et complets. Écartés pour l'instant : un seul fournisseur et un seul parcours, et une dépendance de plus à relire.
- **Jeton de session dans l'URL de retour** : une requête de moins. Écarté : il resterait dans l'historique du navigateur et pourrait être lu par une autre application enregistrée sur `area://`.
- **Codes à usage unique dans une table** : nécessaire avec plusieurs processus serveur. Écarté pour l'instant : une migration pour une valeur qui vit 60 secondes.

## Décision
**Le serveur est le seul client OIDC ; le web et Android reçoivent un code à usage unique et l'échangent contre une session avec PKCE.**

- `GET /auth/google` prend `redirect_uri` (liste autorisée), `state`, `code_challenge` (S256) et redirige vers Google avec un `state` signé et un `nonce` aléatoire.
- `GET /auth/google/callback` vérifie la signature et l'âge du `state`, échange le code, puis vérifie `iss`, `aud`, `exp`, `nonce` et `email_verified`. L'ID token vient directement de Google en TLS : sa signature n'est pas vérifiée (OIDC Core 3.1.3.7). Seuls `fetch` et `node:crypto` sont utilisés.
- `POST /auth/google/session` prend `code` et `codeVerifier`. Le code sert une fois, vit 60 secondes et reste en mémoire.
- Comptes : un `sub` connu donne son utilisateur. Sinon, une nouvelle adresse crée un utilisateur confirmé sans mot de passe. Une adresse existante n'est liée que si Google héberge la boîte (`@gmail.com` ou domaine Workspace) ; si ce compte n'avait jamais été confirmé, son mot de passe est supprimé.

## Conséquences
- ➕ Un seul client Google et une seule redirect URI par serveur ; aucun secret dans les builds web et Android.
- ➕ Aucune nouvelle dépendance, aucune migration.
- ➖ Nous maintenons nous-mêmes les vérifications des claims ; un second fournisseur justifierait une bibliothèque.
- ➖ Un seul processus serveur : un redémarrage ou une seconde instance perd les codes en attente.
- ➖ Un compte existant avec une adresse que Google n'héberge pas ne peut pas utiliser la connexion Google (`account_exists`).
- ➖ Une autre application Android peut s'enregistrer sur `area://` et lancer sa propre connexion ; PKCE l'empêche seulement d'utiliser un code demandé par notre application. Il faudrait des App Links vérifiés pour fermer ce point.
