# 0007. ORM et planification des tâches

- **Statut** : Proposé
- **Date** : 2026-12-07
- **Pourquoi cette décision mérite un registre** : chaque table, migration et tâche de fond du serveur passe par ces deux bibliothèques ; en remplacer une plus tard revient à réécrire la couche de données ou le moteur de hooks.

## Contexte
Laissé ouvert dans [tech-selection-backend.fr.md](../plan/tech-selection-backend.fr.md) §7 et dans l'[ADR-0003](0003-persistence.fr.md). Bloque M04 (schéma et migrations) et M12 (planificateur de hooks), tous deux sur le chemin critique du MVP (14/12).

Forces en jeu :
- L'ADR-0003 fait de PostgreSQL 18 la file d'attente : `UNIQUE (hook_id, external_event_id)` pour la déduplication, `SELECT … FOR UPDATE SKIP LOCKED` pour prendre le travail, `JSONB` pour les définitions de workflows, `ON DELETE CASCADE` pour la suppression de compte. Il indique aussi qu'aucun broker n'est nécessaire.
- Le spike de persistance ([`spikes/db-postgresql/`](../../spikes/db-postgresql/SPIKE.fr.md), #13) a prouvé ces garanties avec le driver `pg` seul, et a listé ce qui manque encore au MVP : un outil de migration, les retries et les dead letters (ENG-RETRY), et une prise de travail qui ne garde pas une transaction ouverte pendant un appel externe.
- Le spike NestJS ([`spikes/backend-nestjs/`](../../spikes/backend-nestjs/SPIKE.md), #6) tourne déjà sur TypeORM (`@nestjs/typeorm` 12, `typeorm` 1.x, `pg` 8) : c'est le seul candidat que l'équipe a utilisé dans cette stack.
- Quatre étudiants, une semaine avant le MVP : le choix doit être utilisable dès le premier jour, pas appris.

Versions vérifiées sur npm le 2026-12-07 :

| Bibliothèque | Version | Licence | Remarque |
|---|---|---|---|
| `typeorm` / `@nestjs/typeorm` | 1.1.4 / 12.0.3 | MIT | intégration Nest officielle ; `setLock("pessimistic_write")` + `setOnLocked("skip_locked")` dans le query builder |
| `prisma` | 8.0.0-rc.40 (`latest`), 7.10.1 (`prev`) | Apache-2.0 | `latest` pointe actuellement vers une release candidate d'une nouvelle version majeure |
| `drizzle-orm` | 0.45.4 | Apache-2.0 | encore avant 1.0 ; pas de module Nest officiel |
| `@nestjs/schedule` | 12.0.4 | MIT | module Nest officiel (cron, interval, timeout) |
| `bullmq` | 6.7.13 | MIT | nécessite Redis |
| `pg-boss` | 12.41.0 | MIT | file stockée dans PostgreSQL, utilise `SKIP LOCKED` |

## Alternatives envisagées
ORM :
- **Prisma** : meilleure expérience développeur orientée schéma et migrations ; écarté pour ce projet car nos deux requêtes centrales (prise de travail `SKIP LOCKED`, containment `JSONB` sur les déclencheurs de workflows) demandent du SQL brut, donc la partie la plus difficile serait de toute façon écrite hors du client typé, et sa version majeure actuelle est en release candidate une semaine avant le MVP.
- **Drizzle** : proche du SQL et entièrement typé, gère `FOR UPDATE SKIP LOCKED` nativement ; écarté *pour l'instant* car il est avant 1.0, n'a pas de module Nest officiel, et personne dans l'équipe ne l'a utilisé, alors que TypeORM tourne déjà dans notre spike.

Tâches :
- **BullMQ + Redis** : file mature avec retries, backoff et tâches différées ; écarté car il ajoute un service à faire tourner, sauvegarder et superviser, et la déduplication doit de toute façon rester dans PostgreSQL (`UNIQUE`), donc l'état des tâches serait réparti entre deux stockages. L'ADR-0003 a choisi la base comme file justement pour éviter cela.
- **pg-boss** : une file sur PostgreSQL avec retries, backoff et dead letters intégrés, le plus proche de nos besoins ; non retenu *pour le MVP* car il crée et gère son propre schéma à côté de nos migrations, et ses tâches ne sont pas dans les mêmes tables que nos événements de hooks et nos exécutions. Il reste la solution de repli si notre propre code de retry grossit (voir Conséquences).

## Décision
- **ORM : TypeORM** via `@nestjs/typeorm`, sur le driver `pg`. Les entités sont des classes TypeScript dans chaque module Nest. Les **migrations** sont générées par la CLI TypeORM, commitées dans `server/`, et exécutées au démarrage du serveur ; `synchronize` vaut toujours `false` hors tests unitaires. Les requêtes que l'ORM exprime mal (containment `JSONB`, prises de travail groupées) passent par le query builder ou du SQL paramétré via la même `DataSource`, jamais par concaténation de chaînes.
- **Tâches : `@nestjs/schedule` + tables PostgreSQL.** Un handler `@Interval` / `@Cron` interroge les hooks à échéance et les événements en attente. Le travail est **pris** dans une transaction courte (`FOR UPDATE SKIP LOCKED`, puis marqué comme pris avec une expiration de bail) et **traité hors** de cette transaction ; un bail expiré rend la ligne de nouveau disponible. Les retries sont des colonnes de la même ligne (nombre de tentatives, prochaine exécution, dernière erreur) et une ligne qui dépasse le nombre maximal de tentatives est marquée en échec (dead letter) et affichée dans l'historique des exécutions. Les colonnes exactes et la durée du bail relèvent de l'ADR de déduplication des hooks et de M04.

## Conséquences
- ➕ Aucun nouveau service : Compose reste serveur + PostgreSQL + clients, une seule sauvegarde couvre tout l'état des tâches.
- ➕ Plusieurs instances du serveur peuvent faire tourner le même planificateur sans risque : `SKIP LOCKED` et les baux font prendre à chaque instance des lignes différentes.
- ➕ C'est la stack sur laquelle tourne déjà le spike NestJS, donc M04 peut partir d'un code qui fonctionne.
- ➕ Événements de hooks, exécutions et retries vivent dans les mêmes tables, donc l'historique des exécutions (web et mobile) lit une seule source.
- ➖ Le typage de TypeORM est plus faible que celui de Prisma ou Drizzle, surtout pour `JSONB` et les requêtes brutes ; nous l'acceptons et nous appuyons sur la validation des DTO et des tests sur la couche repository.
- ➖ Nous écrivons nous-mêmes la logique de retry, de backoff, d'expiration de bail et de dead letter (à peu près ce que pg-boss fournit gratuitement) ; nous l'acceptons car c'est quelques colonnes et une requête à notre échelle. Si elle dépasse cela, nous remplaçons cette partie par pg-boss dans un nouvel ADR.
- ➖ Le polling ajoute une latence allant jusqu'à l'intervalle d'interrogation et des petites requêtes constantes sur la base ; accepté à notre échelle, et l'intervalle est configurable.
