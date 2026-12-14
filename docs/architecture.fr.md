# Architecture

> 🇬🇧 [architecture.md](architecture.md) (version de référence) · Statut : **v1 (2026-12-14)**, décrit `main` à la soutenance du MVP (jalon 2).

AREA exécute un workflow quand une **Action** se produit dans un service : il vérifie une condition facultative, puis exécute une ou plusieurs **REActions** dans d'autres services. Cette page explique les parties du produit, comment elles communiquent et pourquoi elles sont construites ainsi. Chaque choix renvoie à son Architecture Decision Record (ADR), qui contient les alternatives et les preuves. L'authentification, OAuth et les secrets ont [leur propre section](#authentification-oauth-et-secrets).

## Les parties

```
 Navigateur             Téléphone Android
    │                         │
    │ :8081                   │ HTTP, adresse du serveur réglée dans l'app
    ▼                         │
 ┌────────────┐               │
 │ client_web │ Caddy : app web, /client.apk,
 │            │ /api/* et /about.json → server
 └─────┬──────┘               │
       │                      │
       ▼                      ▼
 ┌──────────────────────────────────┐      ┌─────────┐
 │ server  (NestJS, :8080)          │─SMTP→│ mailpit │ :8025
 │ API REST + OpenAPI, about.json,  │      └─────────┘
 │ moteur de workflows, hooks       │
 └─────┬────────────────────┬───────┘
       │ SQL                │ HTTPS
       ▼                    ▼
 ┌────────────┐     GitHub, Gmail, Discord, connexion Google
 │ db         │
 │ PostgreSQL │     client_mobile : construit l'APK dans le volume `apk`, puis s'arrête
 └────────────┘
```

| Partie | Dossier | Technologie | Rôle |
|---|---|---|---|
| Serveur d'application | `server/` | NestJS, TypeScript ([ADR-0002](adr/0002-backend-framework.fr.md)) | Comptes, abonnements aux services, workflows, moteur, hooks, description OpenAPI, `about.json` |
| Base de données | (service Compose `db`) | PostgreSQL 18 ([ADR-0003](adr/0003-persistence.fr.md)), migrations TypeORM ([ADR-0007](adr/0007-orm-and-job-scheduling.fr.md)) | Seul stockage d'état, y compris la file de tâches |
| Client web | `web/` | React + Vite ([ADR-0005](adr/0005-web-client.fr.md)), TanStack Router ([ADR-0013](adr/0013-web-router.fr.md)) | Compte, services, constructeur de workflows, historique des exécutions |
| Client Android | `mobile/` | React Native avec Expo ([ADR-0004](adr/0004-mobile-client.fr.md)) | Compte, services, liste des workflows, activation/désactivation |
| Récepteur de mails | (service Compose `mailpit`) | Mailpit | Reçoit les mails de confirmation en développement |

Tout le produit démarre avec `docker compose up --build` sur une seule machine, sans hébergement géré ([ADR-0006](adr/0006-self-hosted-deployment.fr.md)). Le conteneur `client_web` sert l'APK construit par `client_mobile`, à l'adresse `/client.apk`.

## Comment les parties communiquent

**Par une seule API HTTP documentée, et rien d'autre.** Les clients ne lisent jamais la base de données et n'appellent jamais eux-mêmes un service tiers.

- **OpenAPI est le contrat.** Le serveur sert sa description sur `/openapi.json` et Swagger UI sur `/docs`. Un test de contrat en CI échoue si la description servie et `server/src/openapi/openapi.json` divergent. Les deux clients génèrent leur client typé à partir de ce fichier ([ADR-0009](adr/0009-openapi-client-generator.fr.md)) : un changement incompatible apparaît comme une erreur de type dans le client, pas à l'exécution. Le contrat ne change que par une issue `contract` (voir `WORKFLOW.md`).
- **`about.json` est le catalogue.** Il est construit au démarrage à partir du registre de nœuds : chaque service avec son nom, son icône et sa couleur, et chaque Action et REAction avec le schéma de ses paramètres et de sa sortie ([ADR-0011](adr/0011-node-schema-format.fr.md)). Les clients en tirent leurs formulaires et leur sélecteur de chemins de clés : ajouter un nœud sur le serveur ne demande aucune nouvelle version des clients.
- **Les sessions sont des jetons « bearer ».** Un client envoie `Authorization: Bearer <jeton>` à chaque appel ; le serveur ne stocke qu'un hachage du jeton. Aucun cookie n'est utilisé, c'est pourquoi le serveur accepte toutes les origines (CORS) : le client web peut viser un autre serveur depuis sa page de connexion, comme l'app mobile ([ADR-0016](adr/0016-local-auth.fr.md)).
- **OAuth passe par le serveur.** Pour connecter un service, un client appelle `POST /subscriptions/{service}`, puis ouvre dans un navigateur (Custom Tabs sur Android) l'adresse du fournisseur qu'il reçoit. Le fournisseur renvoie vers le serveur (`/oauth/callback/{service}`), qui stocke les jetons chiffrés en AES-256-GCM ([ADR-0014](adr/0014-token-encryption.fr.md)), puis renvoie le navigateur vers le client. La connexion Google fonctionne de la même façon ([ADR-0018](adr/0018-google-sign-in.fr.md)). Les clients ne voient jamais un jeton de fournisseur.

## Dans le serveur

Chaque module NestJS a une seule tâche.

| Module | Tâche |
|---|---|
| `auth` | Inscription, confirmation de l'email, connexion, sessions, connexion Google, `GET /me` |
| `oauth` | Connexion et déconnexion d'un service, stockage chiffré des jetons, renouvellement des jetons |
| `nodes` | L'interface des nœuds et le registre. `nodes.list.ts` est la seule liste de nœuds ; chaque service vit dans `nodes/services/<service>/` |
| `about` | `about.json`, construit à partir du registre |
| `workflows` | CRUD des workflows et validation à l'enregistrement |
| `engine` | Exécute un workflow pour un événement et enregistre l'exécution |
| `hooks` | L'ordonnanceur : interroge les Actions et lance les exécutions |
| `health`, `openapi` | `GET /health`, la description OpenAPI et Swagger UI |

**Point d'extension.** Le moteur et l'ordonnanceur ne connaissent que l'interface des nœuds (`poll` pour une Action, `execute` pour une REAction) et le registre ; ils n'importent jamais un service. Ajouter un nœud, c'est une classe et une ligne dans `nodes.list.ts` (`server/src/nodes/README.md`).

### Format des workflows

Un document JSON par workflow, stocké dans une colonne `jsonb` : un déclencheur, au plus une condition, et deux listes ordonnées de réactions, `then` et `else`. Une étape lit la sortie des étapes précédentes par des chemins de clés comme `{{ trigger.title }}`, résolus par le serveur sans bibliothèque de gabarits ([ADR-0008](adr/0008-workflow-format.fr.md)). La validation a lieu à l'enregistrement : nœud inconnu, paramètres qui ne respectent pas le schéma, chemin de clé vers un champ que l'étape ne produit pas. Un workflow enregistré peut donc s'exécuter.

### D'un événement à une exécution

```
 toutes les 10 s, sur chaque instance du serveur
   1. réserver les hooks dus   UPDATE … FOR UPDATE SKIP LOCKED, avec un bail (60 s)
   2. interroger l'Action      action.poll(params, curseur) → nouveaux événements + curseur suivant
   3. stocker les événements   INSERT … ON CONFLICT (hook_id, external_event_id) DO NOTHING
                               + enregistrer le curseur, dans une seule transaction
   4. exécuter chaque          moteur : condition → then | else, réactions dans l'ordre,
      événement en attente,    chemins de clés résolus, un enregistrement d'exécution
      du plus ancien au récent avec ses étapes
```

- **Un hook par workflow activé**, créé par l'ordonnanceur lui-même : un workflow inséré par n'importe quel moyen est interrogé.
- **La déduplication est une contrainte de la base** : `UNIQUE (hook_id, external_event_id)` sur `events`. Un événement renvoyé deux fois, par une nouvelle tentative ou par deux instances, est stocké une fois et exécuté une fois ([ADR-0015](adr/0015-hook-polling-and-deduplication.fr.md)).
- **Le curseur et les événements sont enregistrés ensemble.** Si le serveur s'arrête entre deux étapes, la prochaine interrogation repart du dernier curseur enregistré et la contrainte absorbe les répétitions.
- **La file est PostgreSQL.** `SKIP LOCKED` permet à plusieurs instances du serveur de se partager les hooks sans courtier (Redis, RabbitMQ) à faire tourner et à sauvegarder ([ADR-0007](adr/0007-orm-and-job-scheduling.fr.md)). L'intervalle, le bail et la taille des lots se règlent avec `HOOK_POLL_INTERVAL_MS`, `HOOK_LEASE_MS` et `HOOK_BATCH_SIZE`.
- **Une étape en échec arrête l'exécution.** L'exécution est enregistrée `failed` avec l'erreur de l'étape. Quand la cause est une connexion à un service expirée ou révoquée, l'exécution indique quel service reconnecter, pour que les clients puissent l'afficher. Les nouvelles tentatives avec délai croissant et le stockage des échecs définitifs sont prévus pour le produit final (ENG-RETRY, F05–F06).

### Données

Toutes les clés primaires sauf celle de `email_confirmations` sont des UUIDv7. Supprimer un utilisateur supprime tout ce qui en dépend (`ON DELETE CASCADE`) ; supprimer un événement vide seulement `runs.event_id` (`ON DELETE SET NULL`). Seules les colonnes principales sont montrées ; les horodatages `created_at`, `updated_at` et `received_at` sont omis.

```mermaid
erDiagram
    users ||--o{ sessions : "se connecte avec"
    users ||--o{ email_confirmations : "confirme avec"
    users ||--o{ identities : "se connecte avec"
    users ||--o{ subscriptions : "connecte"
    subscriptions ||--|| tokens : "détient"
    users ||--o{ workflows : "possède"
    workflows ||--o| hooks : "interrogé par"
    hooks ||--o{ events : "reçoit"
    workflows ||--o{ runs : "enregistre"
    events |o--o| runs : "déclenche"

    users {
        uuid id PK
        text email UK "en minuscules"
        text password_hash "null pour les comptes Google seuls"
        timestamptz email_verified_at
    }
    sessions {
        uuid id PK
        uuid user_id FK
        bytea token_hash UK "SHA-256 du jeton bearer"
        timestamptz expires_at
    }
    email_confirmations {
        bytea token_hash PK
        uuid user_id FK
        timestamptz expires_at
    }
    identities {
        uuid id PK
        uuid user_id FK
        text provider UK "avec provider_user_id"
        text provider_user_id UK
    }
    subscriptions {
        uuid id PK
        uuid user_id FK "unique avec service"
        text service
    }
    tokens {
        uuid id PK
        uuid subscription_id FK, UK
        text access_token_ciphertext "AES-256-GCM"
        text refresh_token_ciphertext
        timestamptz expires_at
        text_array scopes
    }
    workflows {
        uuid id PK
        uuid user_id FK
        text name
        boolean enabled
        jsonb definition "format de l'ADR-0008"
    }
    hooks {
        uuid id PK
        uuid workflow_id FK, UK
        jsonb cursor
        timestamptz next_poll_at
        timestamptz lease_until
        text last_error
    }
    events {
        uuid id PK
        uuid hook_id FK "unique avec external_event_id"
        text external_event_id "clé de déduplication"
        jsonb payload
        text status "pending, processing, done, failed"
        int attempts
    }
    runs {
        uuid id PK
        uuid workflow_id FK
        uuid event_id FK, UK "mis à null si l'événement est supprimé"
        text status "running, succeeded, failed"
        text branch "then ou else"
        jsonb steps
        text error
        text needs_reconnect "service à reconnecter"
        timestamptz started_at
        timestamptz finished_at
    }
```

| Table | Contenu |
|---|---|
| `users`, `identities`, `sessions`, `email_confirmations` | Comptes, identités de connexion externes, hachages des jetons de session, confirmations en attente |
| `subscriptions`, `tokens` | Une connexion par utilisateur et par service ; ses jetons OAuth, chiffrés |
| `workflows` | Propriétaire, nom, `enabled`, la définition (`jsonb`) |
| `hooks` | Un par workflow : curseur, prochaine interrogation, bail, dernière erreur |
| `events` | Événements reçus des Actions, dédoublonnés, avec leur état de traitement |
| `runs` | Une par exécution : état, étapes (`jsonb`), erreur, service à reconnecter, horodatages |

Le schéma ne change que par des migrations TypeORM dans `server/src/database/migrations/`, appliquées au démarrage du serveur (il fait partie des contrats partagés, voir `WORKFLOW.md`). Les clés UUIDv7 se trient par date de création.

## Authentification, OAuth et secrets

« Se connecter » désigne deux choses différentes. **La connexion** dit qui est l'utilisateur d'AREA. **L'abonnement à un service** permet à AREA d'agir sur son compte GitHub ou Gmail. Chacun a ses routes, ses tables et sa durée de vie. Le code est dans `server/src/auth/` et `server/src/oauth/`.

### Comptes et sessions ([ADR-0016](adr/0016-local-auth.fr.md))

| Route | Rôle |
|---|---|
| `POST /auth/register` | Crée le compte et envoie un lien de confirmation par mail. Répond `202` pour une adresse nouvelle comme déjà utilisée |
| `POST /auth/confirm` | Active le compte. Le jeton sert une fois, pendant 24 h |
| `POST /auth/login` | Renvoie `{ token, expiresAt }`, valable 7 jours. `401` pour un mauvais mail ou mot de passe, `403` seulement après un bon mot de passe sur une adresse non confirmée |
| `POST /auth/logout` | Supprime la session en cours |
| `GET /me` | Le compte connecté |

- **Les mots de passe** sont hachés avec Argon2id de `node:crypto` (19 Mio, 2 passes, 1 voie) et stockés au format PHC, ce qui permet de changer les paramètres plus tard. Ils font de 12 à 128 caractères. Une connexion avec un mail inconnu vérifie quand même un hachage factice : le temps de réponse ne révèle pas qui a un compte.
- **Les jetons** (session et confirmation) sont 32 octets aléatoires. La base ne stocke que leur SHA-256.
- **Toute route exige une session**, sauf ouverture volontaire : un guard global lit `Authorization: Bearer <token>`. Les routes publiques portent `@Public()` ou sont listées dans `server/src/auth/public.ts` (`/health`, `about.json`, les pages OpenAPI, les retours OAuth).
- **Les mails** passent par SMTP (`MAIL_*`) ; avec Compose, Mailpit les intercepte. Sans `MAIL_HOST`, l'inscription répond `503`.

### Connexion avec Google ([ADR-0018](adr/0018-google-sign-in.fr.md))

Le serveur est le seul client de Google : les applications web et Android n'ont aucun secret Google.

```
 client ── GET /auth/google (redirect_uri, state, défi PKCE) ──▶ serveur ──▶ Google
 client ◀── redirect_uri?code=…&state=… ── serveur ◀── /auth/google/callback ── Google
 client ── POST /auth/google/session (code, codeVerifier) ──▶ { token, expiresAt }
```

- `redirect_uri` doit figurer dans une liste autorisée (`AUTH_RETURN_URLS`).
- Le `state` envoyé à Google est signé et expire après 10 minutes ; l'ID token doit porter le bon `nonce`, le bon émetteur, la bonne audience et ne pas être expiré.
- Le code à usage unique sert une fois, pendant 60 secondes, et seulement avec le vérificateur PKCE. Le jeton de session n'apparaît jamais dans une URL.
- Un compte existant avec la même adresse n'est lié que si Google héberge la boîte mail (Gmail ou Workspace). Si ce compte n'avait jamais été confirmé, son mot de passe est supprimé.
- Le résultat est la même session qu'avec un mot de passe.

### Abonnements aux services (OAuth2)

| Service | Comment AREA obtient l'accès | Portée |
|---|---|---|
| GitHub | OAuth2, par utilisateur | `public_repo` |
| Gmail | OAuth2, par utilisateur, avec un refresh token (même client Google que la connexion) | `gmail.send` |
| Discord | Un jeton de bot pour le serveur (`DISCORD_BOT_TOKEN`), sans abonnement par utilisateur | réglée sur le bot |
| Timer | Aucun accès | — |

`POST /subscriptions/{service}` renvoie l'adresse du fournisseur à ouvrir. Le fournisseur redirige vers `/oauth/callback/{service}`, où le serveur vérifie le `state` signé (utilisateur, service, adresse de retour, 10 minutes), échange le code et stocke les jetons. `GET /subscriptions` liste les connexions ; `DELETE /subscriptions/{service}` les supprime avec leurs jetons.

Un nœud ne lit jamais la table `tokens` : il appelle `SubscriptionsService.accessToken(userId, service)`. Un jeton qui expire dans moins d'une minute est d'abord renouvelé. Quand seule une reconnexion peut aider (pas d'abonnement, pas de refresh token, `invalid_grant`), l'exécution note le service à reconnecter.

Un nouveau service OAuth2 demande une entrée dans `server/src/oauth/oauth-providers.ts`, plus son identifiant et son secret client dans l'environnement.

### Chiffrement des jetons ([ADR-0014](adr/0014-token-encryption.fr.md), [SEC-CRYPTO](security/SEC-CRYPTO.fr.md))

Les access tokens et refresh tokens sont chiffrés en **AES-256-GCM**, avec un nouvel IV aléatoire à chaque fois, et stockés sous la forme `v1:<id de clé>:<iv>:<chiffré>:<tag>`. La donnée associée `<service>:<id utilisateur>:<access|refresh>` lie un chiffré à sa ligne : copié chez un autre utilisateur ou dans une autre colonne, il ne se déchiffre pas.

Les clés viennent de `TOKEN_ENCRYPTION_KEYS`. La première chiffre, toutes déchiffrent : on change de clé en ajoutant la nouvelle en tête (les lignes existantes ne sont pas rechiffrées automatiquement). Sans clé, le serveur démarre mais l'abonnement répond `503` ; une valeur mal formée l'arrête au démarrage. **Perdre la clé oblige chaque utilisateur à reconnecter ses services.**

### Secrets

Les secrets viennent de variables d'environnement, lues dans un fichier `.env` jamais commité. [`.env.example`](../.env.example) les documente ; `docker-compose.yml` les transmet au serveur.

| Variable | Protège |
|---|---|
| `POSTGRES_PASSWORD` | La base de données (la valeur par défaut est réservée au développement local) |
| `MAIL_USER`, `MAIL_PASSWORD` | Un vrai serveur SMTP |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | La connexion Google et Gmail |
| `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET` | Les abonnements GitHub |
| `DISCORD_BOT_TOKEN` | Le bot Discord (pas encore listé dans `.env.example`) |
| `OAUTH_STATE_SECRET` | La signature du `state` ; aléatoire à chaque démarrage si vide |
| `TOKEN_ENCRYPTION_KEYS` | Les jetons OAuth stockés |

### Limites du MVP

- Pas de limite de tentatives de connexion, pas de réinitialisation de mot de passe, pas de suppression de compte.
- Les codes Google à usage unique sont gardés en mémoire : un seul processus serveur, et un redémarrage perd les connexions en cours.
- Déconnecter un service supprime nos jetons mais ne les révoque pas chez le fournisseur.
- Pas encore de recherche automatique de secrets dans la CI (#58).

## Clients

- **Web** (`web/`) : React, Vite, TanStack Router, Tailwind sur les jetons de design Blocs ([ADR-0023](adr/0023-web-styling-tailwind.fr.md), Proposed), i18n en anglais et en français, tests de bout en bout Playwright avec axe. Les workflows se construisent en trois étapes : déclencheur, condition, réactions.
- **Android** (`mobile/`) : React Native avec Expo, APK de release construit dans Docker sans EAS ([ADR-0006](adr/0006-self-hosted-deployment.fr.md)), Expo Router ([ADR-0017](adr/0017-mobile-navigation.fr.md)), Jest et React Native Testing Library ([ADR-0012](adr/0012-mobile-testing.fr.md)).

Les deux clients ne dépendent que de la description OpenAPI et de `about.json` ; ils ne partagent aucun code avec le serveur ni entre eux.

## Pourquoi c'est construit ainsi

| Choix | Raison principale | Décision |
|---|---|---|
| TypeScript partout | Chaque membre peut relire n'importe quelle pull request | [ADR-0002](adr/0002-backend-framework.fr.md), [0004](adr/0004-mobile-client.fr.md), [0005](adr/0005-web-client.fr.md) |
| PostgreSQL comme stockage et comme file | Déduplication par contrainte et `SKIP LOCKED` prouvés dans un spike ; un composant de moins à faire tourner | [ADR-0003](adr/0003-persistence.fr.md), [0007](adr/0007-orm-and-job-scheduling.fr.md) |
| Interrogation avec curseurs, pas de webhooks des fournisseurs | Fonctionne sur une machine locale sans adresse publique ; un seul mécanisme pour tous les services | [ADR-0015](adr/0015-hook-polling-and-deduplication.fr.md) |
| Forme de workflow fixe plutôt qu'un graphe | Moteur réduit sur le chemin critique ; suffisant pour une branche `else` et ≥ 4 réactions | [ADR-0008](adr/0008-workflow-format.fr.md) |
| Clients d'API générés | Le contrat est vérifié par le compilateur sur les deux clients | [ADR-0009](adr/0009-openapi-client-generator.fr.md) |
| OAuth et jetons uniquement sur le serveur | Les secrets et jetons des fournisseurs n'atteignent jamais un appareil | [ADR-0014](adr/0014-token-encryption.fr.md), [0018](adr/0018-google-sign-in.fr.md) |

## Écarts connus (2026-12-14)

- Le workflow MVP de bout en bout sur les deux clients (M27 : #97, #98, #100) n'est pas encore clos.
- L'[ADR-0005](adr/0005-web-client.fr.md) cite encore React Flow pour le constructeur ; le client web a remplacé le canevas par un formulaire en trois étapes (#246).
- Les ADR 0015, 0016, 0018 et 0023 sont encore `Proposed`.
- L'Action Timer produit son heure en UTC (ISO 8601) ; une condition sur l'heure locale doit en tenir compte.
