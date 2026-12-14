# AREA

> 🇬🇧 English version: [README.md](README.md)

AREA est une plateforme d'automatisation inspirée d'IFTTT et de Zapier. Les utilisateurs connectent les services qu'ils utilisent déjà (mail, hébergement de code, messagerie, agenda…) et construisent des **workflows** : quand une **Action** se produit dans un service, la plateforme exécute une ou plusieurs **REActions** dans d'autres services, éventuellement en passant par une condition.

Le produit se compose de trois parties qui ne communiquent que par une API HTTP documentée (OpenAPI) :

| Partie | Rôle |
|---|---|
| `server/` | Serveur applicatif : comptes, services, hooks, moteur de workflows, description OpenAPI |
| `web/` | Client web : compte, abonnements aux services, **builder de workflows**, suivi |
| `mobile/` | Client Android : compte, abonnements, liste des workflows, activation/désactivation, historique des exécutions |

> État : **Jalon 2 (MVP)** en cours ; la phase Plan est terminée. Stack : **NestJS** (serveur), **PostgreSQL** (persistance), **React** (web), **React Native avec Expo** (Android) ; voir [`docs/adr/`](docs/adr/README.fr.md) et la [vue d'ensemble de l'architecture](docs/architecture.fr.md). Voir [Démarrage](#démarrage) pour lancer la stack.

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
| `docs/plan/` | Livrables du jalon 1 : choix technologiques, features additionnelles, questions d'architecture, gestion de projet |
| `docs/architecture.fr.md` | Documentation technique : les parties, comment elles communiquent, pourquoi |
| `docs/adr/` | Architecture Decision Records (registres de décisions) |
| `planning/` | Découpage en tâches (WBS), calendrier, chemin critique |
| `spikes/` | Code exploratoire (preuves de concept) servant de preuves pour les choix technologiques |
| `WORKFLOW.md`, `CLAUDE.md`, `docs/roles/`, `.claude/` | Comment l'équipe et l'assistant Claude de chaque membre travaillent ensemble via GitHub (en anglais) |

Chaque document existe en anglais (`*.md`) et en français (`*.fr.md`). L'anglais est la version de référence.

## Démarrage

Prérequis : Docker Engine avec le plugin Compose.

```bash
docker compose up --build
```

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
| Mails envoyés par le serveur (Mailpit) | <http://localhost:8025> |

Le premier build télécharge le SDK Android et prend plusieurs minutes ; les suivants réutilisent le cache Docker. Docker a besoin d'environ 6 Go de mémoire pour ce build (Docker Desktop : Settings > Resources > Memory). Pour démarrer sans l'APK : `docker compose up --build db server`.

La base n'est pas publiée sur l'hôte. Les identifiants par défaut (`area`/`area`) servent uniquement au développement local : définir `POSTGRES_DB`, `POSTGRES_USER` et `POSTGRES_PASSWORD` dans un fichier `.env` pour les remplacer (partir de `.env.example`, qui liste toutes les variables). Les variables `MAIL_*` dirigent le serveur vers un autre serveur SMTP que Mailpit. `docker compose down -v` supprime aussi les volumes de la base et de l'APK.

Pour travailler sur une partie sans Docker, voir son dossier :

| Dossier | Commandes |
|---|---|
| `server/` | `npm ci`, `npm run start:dev`, `npm test`, `npm run test:e2e` |
| `web/` | `npm ci`, `npm run dev`, `npm run build` |
| `mobile/` | `npm ci`, `npm run android`, `npm run typecheck` |
