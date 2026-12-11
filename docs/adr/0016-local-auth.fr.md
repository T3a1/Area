# 0016. Authentification locale : hash des mots de passe, mail de confirmation, session

- **Statut** : Proposé
- **Date** : 2026-12-11
- **Pourquoi cette décision mérite un registre** : chaque endpoint, le client web et le client mobile dépendent de la façon dont un utilisateur prouve son identité ; le format du hash et le type de session sont des données stockées et un contrat public (OpenAPI), donc les changer plus tard oblige à migrer les comptes et casse les deux clients.

## Contexte
Les issues #60 (inscription + confirmation par mail), #61 (login + sessions) et #62 (Google OIDC) construisent le système d'utilisateurs, qui n'existe pas encore : pas de `server/src/auth/`, et `/workflows` répond 401 à tout le monde car rien ne renseigne `request.user` (contrat écrit dans #61). L'ADR-0002 fixe NestJS et `class-validator` ; l'ADR-0007 fixe TypeORM ; aucun ADR ne couvre mots de passe, mail ou sessions.

Ce qui doit tenir :
- les mots de passe ne sont jamais stockés en clair, seulement sous forme de hash lent et salé (règles de `docs/roles/auth-infra.md` : ne jamais journaliser un secret) ;
- un utilisateur doit confirmer son adresse par mail avant de se connecter (#60, #61) ;
- la déconnexion révoque la session côté serveur (#61 : « revoked on logout ») ;
- la **même** session fonctionne pour le client web (navigateur) et le client Android (Expo), et pour la connexion Google de #62, qui doit aboutir au même type de session ;
- les endpoints sont décrits en OpenAPI (l'ADR-0009 génère les clients) ;
- `docker compose up` sur un clone neuf doit fonctionner, y compris une boîte mail pour lire les mails de confirmation (aucun compte SMTP réel dans le dépôt).

Contraintes : quatre étudiants, MVP le 14/12, final le 18/01 ; l'image du serveur est `node:24-alpine` ; toute nouvelle librairie demande un registre.

Preuves (vérifiées le 2026-12-11) : `node:crypto` en Node 24 fournit `crypto.argon2()` ; un hash Argon2id (19 Mio, 2 passes, 1 voie, tag de 32 octets) prend environ 20 ms sur la machine de développement. Versions actuelles : `argon2` 0.45.2 (MIT, build natif), `@node-rs/argon2` 2.2.2 (MIT, binaires précompilés), `bcryptjs` 3.0.3 (BSD-3-Clause, JS pur), `bcrypt` 6.0.0 (MIT, build natif), `nodemailer` 10.6.6 (MIT-0, aucune dépendance d'exécution).

## Alternatives considérées
**Hash des mots de passe**
- **`argon2` / `@node-rs/argon2`** : même algorithme. Écarté pour ce projet : une dépendance (build natif ou binaire) pour ce que `node:crypto` fait déjà.
- **bcrypt (`bcrypt`, `bcryptjs`)** : très connu. Écarté : Argon2id est le premier choix actuel d'OWASP, bcrypt tronque les mots de passe à 72 octets, et il demande aussi une dépendance.
- **scrypt de `node:crypto`** : aucune dépendance, disponible sur d'anciens Node. Gardé comme solution de repli si `crypto.argon2` s'avère inutilisable dans notre image.

**Mail de confirmation**
- **Parler SMTP à la main** : aucune dépendance, écarté : TLS, authentification et encodage ne valent pas la relecture dans un projet étudiant.
- **Une API de mail transactionnel (SendGrid, Resend…)** : écarté : hébergement managé, un compte et un secret pour un projet qui doit tourner en local (CLAUDE.md, ADR-0006).
- **Notre propre service Gmail (M13b)** : écarté : il envoie depuis l'abonnement d'un *utilisateur*, qui n'existe pas avant l'utilisateur.

**Lien de confirmation**
- **Un jeton signé sans état (JWT)** : pas de table. Écarté : « lien réutilisé refusé » demande de l'état de toute façon, et une clé de signature est un secret de plus.

**Session**
- **JWT d'accès sans état serveur** : pas de requête. Écarté : la déconnexion ne peut pas le révoquer avant expiration, ce que #61 exige ; les refresh tokens ramènent l'état.
- **Session par cookie** (`express-session` ou équivalent) : standard pour les navigateurs. Écarté : le client Android n'a pas de cookie jar fiable, il faut une protection CSRF, et le client web peut être servi depuis une autre origine que l'API.
- **Stratégies Passport.js** : écarté pour le MVP : une couche d'abstraction et une dépendance pour un simple contrôle d'en-tête `Authorization` ; un guard Nest fait environ 30 lignes.

## Décision
**Argon2id de `node:crypto`, `nodemailer` en SMTP avec un conteneur Mailpit en développement, jetons de confirmation hachés à usage unique, et sessions opaques de type bearer stockées hachées dans PostgreSQL.**

- **Hash du mot de passe** : `crypto.argon2('argon2id', …)`, sel aléatoire de 16 octets, 19 Mio de mémoire, 2 passes, 1 voie, tag de 32 octets (profil minimal OWASP). Stocké dans `users.password_hash` comme chaîne PHC (`$argon2id$v=19$m=19456,t=2,p=1$<sel>$<hash>`), pour que les paramètres puissent changer et que les anciens hashs restent vérifiables. Comparaison avec `timingSafeEqual`. Longueur minimale 12, maximale 128. Un login avec un email inconnu exécute un hash factice pour que le temps de réponse ne révèle pas les comptes.
- **Email** : stocké en minuscules (déjà imposé par le schéma).
- **Inscription** : `POST /auth/register` répond `202` avec le même corps que l'adresse soit nouvelle ou déjà prise, pour ne pas révéler qui a un compte. Pour une adresse déjà confirmée, rien n'est envoyé.
- **Jeton de confirmation** : 32 octets aléatoires, base64url, envoyé dans le mail sous forme de lien vers le client web. Seul son SHA-256 est stocké. Il expire après 24 heures et est supprimé à l'usage. `POST /auth/confirm` avec `{ token }` renseigne `email_verified_at` ; un jeton inconnu, expiré ou utilisé reçoit la même réponse `400`. C'est un `POST` (et non un lien qui modifie des données en `GET`) pour qu'un scanner de mails qui ouvre les liens ne puisse ni l'activer ni le consommer.
- **Mailer** : `nodemailer` (nouvelle dépendance), réglages SMTP dans `MAIL_HOST`, `MAIL_PORT`, `MAIL_FROM` (et `MAIL_USER` / `MAIL_PASSWORD` pour un vrai serveur), listés sans valeur secrète dans `.env.example`. Dans Compose, un conteneur **Mailpit** capte les mails en développement (interface web pour les lire). Sans `MAIL_HOST` le serveur démarre et l'inscription répond `503`.
- **Session** : `POST /auth/login` refuse un mauvais email ou mot de passe avec un seul `401` ; « non confirmé » (`403`) n'est répondu qu'après un mot de passe correct. Il renvoie `{ token, expiresAt }` : 32 octets aléatoires, base64url. Seul le SHA-256 est stocké dans une table `sessions` (`id`, `user_id`, `token_hash`, `created_at`, `expires_at`). Durée de vie 7 jours, fixe (pas de renouvellement glissant pour le MVP).
- **Usage** : les clients envoient `Authorization: Bearer <token>`. Un guard Nest global cherche le hash, rejette les sessions absentes, inconnues ou expirées avec `401`, et renseigne `request.user = { id }` ; un décorateur `@Public()` ouvre l'inscription, la confirmation, le login, les callbacks OAuth qui en ont besoin, `/health` et le document OpenAPI. `@CurrentUser()` passe dans `server/src/auth/` et `workflows/current-user.ts` le réexporte (comme convenu dans #61). `POST /auth/logout` supprime la ligne.
- **Connexion Google (#62)** crée la même ligne `sessions`, donc le reste du serveur ignore comment l'utilisateur s'est connecté.
- **Schéma** : deux nouvelles tables, `email_confirmations` (`token_hash`, `user_id`, `expires_at`) et `sessions`. C'est un changement de contrat : une migration dans `server/src/database/migrations/`, demandée à ses propriétaires avec `/ask` (label `contract`) avant le code qui l'utilise.
- **Jamais journalisés** : mots de passe, hashs, jetons de confirmation et jetons de session, en clair ou hachés.

## Conséquences
- ➕ Un dump qui fuit ne contient ni mots de passe réutilisables ailleurs ni jetons de session valides, puisque seuls des hashs sont stockés.
- ➕ Un seul mécanisme de session pour le web, Android et la connexion Google ; les clients générés n'ont besoin que d'un en-tête bearer.
- ➕ La déconnexion et la « révocation de toutes les sessions » sont réelles, car c'est le serveur qui décide.
- ➕ Une seule nouvelle dépendance (`nodemailer`) et un seul nouveau conteneur (Mailpit, développement uniquement) ; le hash utilise ce que Node fournit.
- ➖ **`crypto.argon2` est récent** et demande Node ≥ 24.7 : l'image et la CI doivent rester sur un Node 24 qui l'a. Vérifié le 2026-12-11 : elle fonctionne sur Node 26.7 en local ; la documentation de Node v24.8 la marque expérimentale (stabilité 1), son statut dans les versions suivantes n'a pas été confirmé ; elle n'a pas été exécutée dans `node:24-alpine` (Docker n'était pas lancé). La première PR de #60 devra la tester dans la vraie image. Accepté ; scrypt est le repli et le préfixe PHC permet de changer plus tard.
- ➖ Chaque requête authentifiée coûte une lecture en base. Accepté : une requête indexée, minime face au reste.
- ➖ Un jeton bearer conservé par le client web (stockage local ou mémoire) peut être lu par un script injecté (XSS), ce qu'un cookie `HttpOnly` empêcherait. Accepté pour garder un seul mécanisme pour les deux clients ; le client web ne doit pas afficher de HTML non fiable.
- ➖ Pas de limitation de débit, de réinitialisation de mot de passe ni de suppression de compte dans le MVP, donc un mot de passe peut être deviné en ligne. Accepté pour le 14/12 ; un guard de limitation est prévu en suite, à lister dans l'issue avant la soutenance.
- ➖ La migration et la modification de Compose appartiennent à d'autres propriétaires, donc #60 les attend.
