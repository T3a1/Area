# 0015. Polling des hooks et déduplication des événements

- **Statut** : Proposé
- **Date** : 2026-12-11
- **Pourquoi cette décision mérite un registre** : chaque exécution de workflow commence ici ; une erreur dans cette boucle exécute deux fois les réactions d'un utilisateur ou perd un événement sans bruit, et la changer plus tard oblige à migrer les curseurs et les événements stockés.

## Contexte
Les services du MVP (GitHub, Gmail, Discord, Timer) ne nous appellent pas : le serveur doit **interroger** (poller) le déclencheur de chaque workflow et trouver ce qui est nouveau depuis la dernière fois. L'[ADR-0003](0003-persistence.fr.md) fait de PostgreSQL la file d'attente (`UNIQUE (hook_id, external_event_id)`, `FOR UPDATE SKIP LOCKED`), et l'[ADR-0007](0007-orm-and-job-scheduling.fr.md) a choisi `@nestjs/schedule` avec une prise de travail courte et un bail, en laissant « les colonnes exactes et la durée du bail » à ce registre. Le schéma (M04) a déjà `hooks` (un par workflow) et `events`.

Forces en jeu :
- **Jamais deux fois** : une réaction poste un message ou envoie un mail ; l'exécuter deux fois est un bug visible.
- **Jamais perdu** : un événement vu par un poll doit lancer son exécution, même si le serveur s'arrête entre les deux.
- **Plusieurs instances** : `docker compose up --scale server=2`, ou un tick lent qui chevauche le suivant, ne doit pas poller le même hook deux fois en même temps.
- **Les appels externes sont lents ou échouent** : un poll ne doit garder ni transaction ni verrou, et un service en panne ne doit pas bloquer les autres.
- **Premier poll** : activer un workflow ne doit pas déclencher tous les anciens éléments du service.
- Implémenté dans #71 (boucle du planificateur) et #72 (polling, curseur, déduplication).

## Alternatives envisagées
- **Webhooks entrants** (le service nous pousse les événements) : pas de latence de polling, mais chaque service demande une URL HTTPS publique, un appel d'enregistrement et une vérification de signature, et Timer ou Gmail sans Pub/Sub n'ont pas de push du tout. Écarté pour le MVP ; un webhook pourra plus tard alimenter la même table `events`, et la déduplication ci-dessous restera valable.
- **Une bibliothèque de file (pg-boss) pour les polls** : déjà écartée pour le MVP par l'ADR-0007 ; elle garderait l'état des tâches hors de nos tables `hooks` et `events`.
- **Dédupliquer en mémoire** (ensemble des ids vus par processus) : perdu au redémarrage et non partagé entre instances. Écarté.
- **Curseur seul, sans clé unique** : le plus simple, mais un crash entre « exécution lancée » et « curseur enregistré » rejoue l'événement, et les services paginés par date renvoient deux fois l'élément à la limite. Écarté : le curseur limite ce que l'on demande, la clé unique garantit ce que l'on stocke.

## Décision
**Chaque workflow activé a un hook. Une boucle de planification prend les hooks dus avec `FOR UPDATE SKIP LOCKED` et un bail, interroge chacun hors de toute transaction à partir de son curseur, enregistre les nouveaux événements et le nouveau curseur dans une seule transaction où `UNIQUE (hook_id, external_event_id)` écarte les doublons, puis lance une exécution par événement en attente.**

### Hooks
- Une ligne de `hooks` par workflow (`UNIQUE (workflow_id)`). Chaque tick insère d'abord les hooks manquants des workflows activés (`ensureHooks`), dus immédiatement. Un workflow désactivé garde son hook mais n'est jamais pris.
- Colonnes : `next_poll_at` (quand il est dû), `lease_until` (pris jusqu'à), `cursor` (`jsonb`), `last_polled_at`, `last_error`.

### Boucle de planification (`server/src/hooks/`)
- Toutes les `HOOK_POLL_INTERVAL_MS` (10 000 par défaut), un tick ; un tick est sauté tant que le précédent tourne.
- **Prise** : une seule instruction prend jusqu'à `HOOK_BATCH_SIZE` (10 par défaut) hooks dont le workflow est activé, `next_poll_at <= now()` et le bail libre ou expiré, les plus anciens d'abord, avec `FOR UPDATE OF h SKIP LOCKED`, et fixe `lease_until = now() + HOOK_LEASE_MS` (60 000 par défaut). Les verrous de ligne ne durent que cette instruction.
- **Poll** : hors de toute transaction, les hooks d'un lot en parallèle.
- **Libération** : `lease_until = NULL`, `last_polled_at = now()`, `last_error` = l'erreur du poll ou `NULL`, `next_poll_at = now() + HOOK_POLL_INTERVAL_MS`. Un poll en échec est retenté à l'intervalle suivant.
- Une instance qui meurt garde ses hooks jusqu'à l'expiration de leur bail ; ensuite n'importe quelle instance les reprend.
- Les trois réglages sont des entiers positifs ; une valeur invalide arrête le serveur au démarrage.

### Curseur
- L'Action (`ActionNode.poll(params, cursor, context)`) choisit le format de son curseur (dernier id, date, history id…) et renvoie `{ events, cursor }`.
- `hooks.cursor` stocke `{ "trigger": { service, action, params }, "state": <curseur du nœud> }`. Si le déclencheur du workflow diffère de celui stocké (comparé avec les clés d'objet triées, car `jsonb` les réordonne), le poll repart de `null`.
- `null` signifie premier poll : l'Action ne renvoie aucun événement, seulement son curseur de départ, pour que les anciens éléments ne se déclenchent pas.

### Événements et déduplication
- Dans **une seule transaction** : chaque événement est inséré avec `ON CONFLICT ON CONSTRAINT events_hook_id_external_event_id_key DO NOTHING`, puis le nouveau curseur est enregistré. Les deux avancent ensemble ou pas du tout.
- Ensuite, hors transaction, chaque événement `pending` du hook, du plus ancien au plus récent : `processing` (`attempts + 1`) → `WorkflowEngine.run(workflow, { eventId, payload })` → `done` ; `failed` avec `last_error` si le moteur lui-même lève une erreur. Une exécution dont une étape échoue est enregistrée comme exécution en échec ([ADR-0008](0008-workflow-format.fr.md)) ; son événement est `done`.
- Prendre tous les événements `pending`, pas seulement les nouveaux, exécute les événements d'un poll précédent dont l'exécution n'a jamais démarré. `runs.event_id` est unique : au plus une exécution par événement.

## Conséquences
- ➕ Les doublons sont arrêtés par la base, quelle que soit leur cause : polls qui se chevauchent, bail expiré pendant un poll lent, crash, ou service qui renvoie deux fois le même élément.
- ➕ Un événement est soit non enregistré (le curseur n'a pas bougé, le poll suivant le redemande), soit enregistré et exécuté ; un crash entre les deux est rattrapé au poll suivant.
- ➕ Plusieurs instances du serveur se partagent le travail sans autre coordination que PostgreSQL.
- ➕ Un service lent ou en panne ne retarde que ses propres hooks, et son erreur est visible dans `hooks.last_error`.
- ➖ Latence jusqu'à `HOOK_POLL_INTERVAL_MS` plus la durée du poll, et une petite requête par tick même sans travail ; accepté à notre échelle.
- ➖ Un workflow désactivé puis réactivé garde son curseur : il déclenche les événements survenus pendant qu'il était désactivé. Accepté pour le MVP ; remettre le curseur à zéro à la réactivation est un petit changement ultérieur.
- ➖ Un événement laissé en `processing` par un crash pendant son exécution n'est pas retenté : les retries, le backoff et les dead letters relèvent d'ENG-RETRY (F05, F06).
- ➖ Un poll plus lent que `HOOK_LEASE_MS` laisse une autre instance poller le même hook en même temps. Les clés uniques empêchent toujours un second événement stocké et une seconde exécution (la ligne d'exécution est insérée avant toute étape), mais le service est appelé deux fois et l'instance perdante peut marquer l'événement `failed` alors que son exécution a réussi.
