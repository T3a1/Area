# AREA

> 🇬🇧 English version: [README.md](README.md)

AREA est une plateforme d'automatisation inspirée d'IFTTT et de Zapier. Les utilisateurs connectent les services qu'ils utilisent déjà (mail, hébergement de code, messagerie, agenda…) et construisent des **workflows** : quand une **Action** se produit dans un service, la plateforme exécute une ou plusieurs **REActions** dans d'autres services, éventuellement en passant par une condition.

Le produit se compose de trois parties qui ne communiquent que par une API HTTP documentée (OpenAPI) :

| Partie | Rôle |
|---|---|
| `server/` | Serveur applicatif : comptes, services, hooks, moteur de workflows, description OpenAPI |
| `web/` | Client web : compte, abonnements aux services, **builder de workflows**, suivi |
| `mobile/` | Client Android : compte, abonnements, liste des workflows, activation/désactivation, historique des exécutions |

> État : **Jalon 2 (MVP)** livré : tout le produit démarre avec Docker Compose et exécute un workflow de bout en bout sur le web et sur Android. Suite : jalon 3 (produit final). Stack : **NestJS** (serveur), **PostgreSQL** (persistance), **React** (web), **React Native avec Expo** (Android) ; voir [`docs/adr/`](docs/adr/README.fr.md) et la [vue d'ensemble de l'architecture](docs/architecture.fr.md). Voir [Démarrage](#démarrage) pour lancer la stack et [Documentation](#documentation) pour tous les documents.

## Équipe

| Membre | Domaine principal |
|---|---|
| Romane | Client web, UI/UX, accessibilité |
| Léandre | Serveur applicatif, moteur de workflows, hooks, Docker (Compose, images, déploiement) |
| Thomas | Client Android |
| David | Authentification, OAuth2/OIDC, CI, secrets |

## Jalons

| Date | Événement |
|---|---|
| 23/11/2026 | Début du projet |
| 29/11/2026 23:42 | Date limite d'inscription aux soutenances |
| **01/12/2026** | Soutenance jalon 1 : **Plan** |
| **14/12/2026** | Soutenance jalon 2 : **MVP** |
| 17/01/2027 23:42 | Fin du projet (rendu final) |
| **18/01/2027** | Soutenance jalon 3 : **Produit final** |

## Organisation du dépôt

| Chemin | Contenu |
|---|---|
| `server/` | Serveur applicatif (NestJS) |
| `web/` | Client web (React + Vite) |
| `mobile/` | Client Android (React Native + Expo) |
| `docs/` | Documentation technique, décisions (ADR), plan, sécurité, design : voir [Documentation](#documentation) |
| `planning/` | Découpage en tâches (WBS), calendrier, chemin critique, changements du plan |
| `spikes/` | Code exploratoire (preuves de concept) servant de preuves pour les choix technologiques |
| `docker-compose.yml`, `.env.example` | Toute la stack et toutes les variables qu'elle lit |
| `.github/` | CI (lint, tests, build, recherche de secrets), tests d'intégration du serveur, releases |
| `WORKFLOW.md`, `CLAUDE.md`, `docs/roles/`, `.claude/` | Comment l'équipe et l'assistant Claude de chaque membre travaillent ensemble via GitHub (en anglais) |

## Documentation

L'anglais est la version de référence. Les documents de `docs/` et `planning/` existent aussi en français (`*.fr.md`) ; les autres sont en anglais.

**Produit et architecture**

| Document | À quoi il sert |
|---|---|
| [docs/architecture.fr.md](docs/architecture.fr.md) | **Commencer ici.** Les trois parties, comment elles communiquent (contrat OpenAPI, OAuth via le serveur), l'intérieur du serveur (moteur, hooks, nœuds), authentification et secrets, pourquoi c'est construit ainsi, manques connus |
| [docs/data-and-workflows.fr.md](docs/data-and-workflows.fr.md) | Le schéma de la base migration par migration, puis un vrai workflow suivi de sa définition JSON jusqu'au run enregistré |
| [docs/plan/personas-and-use-cases.fr.md](docs/plan/personas-and-use-cases.fr.md) | Pour qui est AREA, ce que ces personnes automatisent, et pourquoi ces services et ces fonctionnalités |
| [docs/plan/services-catalogue.fr.md](docs/plan/services-catalogue.fr.md) | Services, Actions et REActions, et le périmètre du MVP |
| Description de l'API | Servie par le serveur : <http://localhost:8080/openapi.json> et Swagger UI sur <http://localhost:8080/docs> (committée dans `server/src/openapi/openapi.json`) |

**Décisions**

| Document | À quoi il sert |
|---|---|
| [docs/adr/README.fr.md](docs/adr/README.fr.md) | Index et format des Architecture Decision Records (contexte, alternatives, décision, conséquences) |
| [ADR-0008](docs/adr/0008-workflow-format.fr.md) | Format des workflows et modèle du moteur |
| [ADR-0015](docs/adr/0015-hook-polling-and-deduplication.fr.md) | Polling des hooks et déduplication des événements |
| [ADR-0014](docs/adr/0014-token-encryption.fr.md) | Stockage et chiffrement des tokens OAuth |

**Plan et gestion de projet**

| Document | À quoi il sert |
|---|---|
| [planning/project-wbs.fr.md](planning/project-wbs.fr.md) | Tâches, responsables, dates, dépendances, chemin critique, risques, et le journal des changements du plan avec leurs causes et leur coût |
| [docs/plan/README.fr.md](docs/plan/README.fr.md) | Livrables du jalon 1 (Plan) |
| [docs/plan/tech-selection-backend.fr.md](docs/plan/tech-selection-backend.fr.md), [frontend](docs/plan/tech-selection-frontend.fr.md), [persistance](docs/plan/tech-selection-persistence.fr.md) | Comparaisons et choix technologiques |
| [docs/plan/additional-features.fr.md](docs/plan/additional-features.fr.md) | Les fonctionnalités additionnelles choisies, leurs responsables et leurs critères d'acceptation |
| [docs/plan/architecture-questions.fr.md](docs/plan/architecture-questions.fr.md) | La question d'architecture de chaque membre |
| [docs/plan/project-management.fr.md](docs/plan/project-management.fr.md) | Méthode (Kanban avec une revue hebdomadaire) et outils |
| [spikes/README.md](spikes/README.md), [spikes/DISTANCE.md](spikes/DISTANCE.md) | Règles des spikes et distance parcourue par chacun (un `SPIKE.md` par candidat) |
| [CHANGELOG.md](CHANGELOG.md) | Versions publiées |

**Sécurité**

| Document | À quoi il sert |
|---|---|
| [docs/security/SEC-CRYPTO.fr.md](docs/security/SEC-CRYPTO.fr.md) | Chiffrement des tokens tiers au repos : conception, fourniture des clés, rotation, où observer chaque critère |
| [.env.example](.env.example) | Chaque secret et réglage, avec sa valeur par défaut ; les secrets viennent uniquement de l'environnement, et gitleaks analyse chaque PR |

**Design**

| Document | À quoi il sert |
|---|---|
| [docs/design/README.fr.md](docs/design/README.fr.md) | Charte « Blocs » commune au web et à Android : logo, couleurs, typographie, espacements, ton |
| `docs/design/components/` | Une spécification par composant (Button, WorkflowCard, StepBar…) |
| `docs/design/mockup/` | Maquettes web et mobile |

**Travailler sur le code**

| Document | À quoi il sert |
|---|---|
| [HOWTOCONTRIBUTE.fr.md](HOWTOCONTRIBUTE.fr.md) | Ajouter une Action ou une REAction (un nœud) en quatre étapes, ou un nouveau service |
| [server/README.md](server/README.md) | Lancer le serveur seul |
| [server/src/nodes/README.md](server/src/nodes/README.md) | L'interface et le registre des nœuds |
| [server/src/auth/google/README.md](server/src/auth/google/README.md) | Configurer la connexion Google |
| [web/README.md](web/README.md) | Lancer et tester le client web, client API, tokens, langues, vérifications d'accessibilité |
| [WORKFLOW.md](WORKFLOW.md) | Processus d'équipe : issues, board, labels, reviews, approbations |

## Démarrage

Prérequis : Docker Engine avec le plugin Compose.

```bash
cp .env.example .env
docker compose up --build
```

La stack démarre avec un `.env` vide. Pour connecter des services et exécuter des workflows, remplir ces valeurs dans `.env` (chacune est décrite dans [.env.example](.env.example)) :

| Variable | Nécessaire pour | Sans elle |
|---|---|---|
| `TOKEN_ENCRYPTION_KEYS` | Enregistrer toute connexion à un service, chiffrée ([SEC-CRYPTO](docs/security/SEC-CRYPTO.fr.md)). Générer avec `openssl rand -base64 32`, puis indiquer `k1:<valeur>` | Connecter un service répond `503` |
| `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET` | Action et REAction GitHub (app OAuth avec le callback `http://localhost:8080/oauth/callback/github`) | `503` à la connexion |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Connexion Google et REAction Gmail ([configuration](server/src/auth/google/README.md)) | `503` sur les routes Google |
| `DISCORD_BOT_TOKEN` | REAction Discord | Les étapes Discord échouent |

Cette commande construit et lance tout le produit :

| Service | Rôle |
|---|---|
| `db` | PostgreSQL 18, données conservées dans le volume nommé `db-data` |
| `server` | Serveur d'application, attend que la base soit en bonne santé |
| `mailpit` | Capture des mails en développement : reçoit les mails envoyés par le serveur (confirmation de compte) |
| `client_mobile` | Construit l'APK Android de release (`expo prebuild` + Gradle `assembleRelease`, sans EAS), le copie dans le volume partagé `apk`, puis s'arrête |
| `client_web` | Client web, servi une fois le serveur en bonne santé et l'APK construit |

| Quoi | URL |
|---|---|
| Client web | <http://localhost:8081> |
| APK Android | <http://localhost:8081/client.apk> |
| Serveur via le client web | <http://localhost:8081/api/> (par exemple <http://localhost:8081/api/health>) et <http://localhost:8081/about.json> |
| Serveur | <http://localhost:8080> (health check : <http://localhost:8080/health>) |
| Description de l'API | <http://localhost:8080/openapi.json>, Swagger UI sur <http://localhost:8080/docs> |
| Mails envoyés par le serveur (Mailpit) | <http://localhost:8025> |

Le premier build télécharge le SDK Android et prend plusieurs minutes ; les suivants réutilisent le cache Docker. Docker a besoin d'environ 6 Go de mémoire pour ce build (Docker Desktop : Settings > Resources > Memory). Pour démarrer sans l'APK : `docker compose up --build db server`.

La base n'est pas publiée sur l'hôte. Les identifiants par défaut (`area`/`area`) servent uniquement au développement local : définir `POSTGRES_DB`, `POSTGRES_USER` et `POSTGRES_PASSWORD` dans un fichier `.env` pour les remplacer (partir de `.env.example`, qui liste toutes les variables). Les variables `MAIL_*` dirigent le serveur vers un autre serveur SMTP que Mailpit. `docker compose down -v` supprime aussi les volumes de la base et de l'APK.

Pour travailler sur une partie sans Docker, voir son dossier :

| Dossier | Commandes |
|---|---|
| `server/` | `npm ci`, `npm run start:dev`, `npm run lint`, `npm test` (unitaires et contrat OpenAPI), `npm run test:e2e` (intégration, nécessite un PostgreSQL dans `DATABASE_URL`) |
| `web/` | `npm ci`, `npm run dev`, `npm run lint`, `npm test` (unitaires), `npm run test:e2e` (Playwright + axe), `npm run build` |
| `mobile/` | `npm ci`, `npm run android`, `npm run typecheck`, `npm test` (Jest) |
