# Modèle de données et exemple de workflow

> 🇬🇧 [data-and-workflows.md](data-and-workflows.md) · État : **v1 (2026-12-14)**, décrit `main` à la soutenance MVP

Cette page montre comment la base de données a évolué, migration par migration, puis suit un vrai workflow depuis sa définition JSON jusqu'au run enregistré. Les décisions derrière sont dans l'[ADR-0003](adr/0003-persistence.fr.md) (PostgreSQL), l'[ADR-0007](adr/0007-orm-and-job-scheduling.fr.md) (TypeORM, la base comme file de tâches), l'[ADR-0008](adr/0008-workflow-format.fr.md) (format des workflows) et l'[ADR-0015](adr/0015-hook-polling-and-deduplication.fr.md) (hooks et déduplication).

## Schéma de la base par version

Le schéma ne change que par des migrations TypeORM dans `server/src/database/migrations/`. Le serveur applique celles en attente au démarrage, chacune dans sa propre transaction, donc `docker compose up` sert toujours un schéma à jour. Chaque clé est un UUIDv7 généré par PostgreSQL (`uuidv7()`), trié par date de création. Chaque clé étrangère est en `ON DELETE CASCADE`, sauf `runs.event_id` (`SET NULL`) : supprimer un utilisateur supprime tout ce qui lui appartient.

| Version | Migration | Date | Issue | Changement |
|---|---|---|---|---|
| v1 | `InitialSchema` | 08/12 | #59 | 8 tables : comptes, workflows, file des hooks, runs, jetons OAuth |
| v2 | `AuthTables` | 12/12 | #172 | Confirmation d'e-mail et sessions pour les comptes locaux |
| v3 | `RunNeedsReconnect` | 13/12 | #190 | Un run enregistre le service à reconnecter |

### v1 : InitialSchema

```mermaid
erDiagram
    users ||--o{ identities : "se connecte avec"
    users ||--o{ workflows : "possède"
    users ||--o{ subscriptions : "connecte"
    subscriptions ||--o| tokens : "détient"
    workflows ||--o| hooks : "interrogé par"
    hooks ||--o{ events : "stocke"
    workflows ||--o{ runs : "a"
    events |o--o| runs : "lance"

    users {
        uuid id PK
        text email UK "en minuscules"
        text password_hash "null pour un compte Google seul"
        timestamptz email_verified_at
        timestamptz created_at
        timestamptz updated_at
    }
    identities {
        uuid id PK
        uuid user_id FK
        text provider "UK avec provider_user_id"
        text provider_user_id
        timestamptz created_at
    }
    workflows {
        uuid id PK
        uuid user_id FK
        text name
        boolean enabled
        jsonb definition "document ADR-0008"
        timestamptz created_at
        timestamptz updated_at
    }
    hooks {
        uuid id PK
        uuid workflow_id FK, UK
        jsonb cursor
        timestamptz next_poll_at
        timestamptz lease_until
        timestamptz last_polled_at
        text last_error
        timestamptz created_at
    }
    events {
        uuid id PK
        uuid hook_id FK "UK avec external_event_id"
        text external_event_id
        jsonb payload
        text status "pending, processing, done, failed"
        integer attempts
        timestamptz next_attempt_at
        timestamptz lease_until
        text last_error
        timestamptz received_at
    }
    runs {
        uuid id PK
        uuid workflow_id FK
        uuid event_id FK, UK "SET NULL"
        text status "running, succeeded, failed"
        text branch "then, else"
        jsonb steps
        text error
        timestamptz started_at
        timestamptz finished_at
    }
    subscriptions {
        uuid id PK
        uuid user_id FK "UK avec service"
        text service
        timestamptz created_at
    }
    tokens {
        uuid id PK
        uuid subscription_id FK, UK
        text access_token_ciphertext
        text refresh_token_ciphertext
        timestamptz expires_at
        text_array scopes
        timestamptz created_at
        timestamptz updated_at
    }
```

Quatre groupes de tables :

- **Qui est l'utilisateur** : `users`, et `identities` pour chaque connexion externe (Google). `password_hash` est vide pour un compte créé avec Google.
- **Ce que l'utilisateur a construit** : `workflows` contient tout le workflow dans un seul document `jsonb` ; il n'y a pas de table par étape, donc le format peut évoluer grâce à son champ `version` ([ADR-0008](adr/0008-workflow-format.fr.md)).
- **La file et son historique** : `hooks` (un par workflow), `events` (ce qu'une interrogation a trouvé) et `runs` (ce que le moteur a fait). PostgreSQL sert de file de tâches : pas de Redis ni de broker ([ADR-0007](adr/0007-orm-and-job-scheduling.fr.md)).
- **L'accès aux services** : `subscriptions` (une par utilisateur et par service) et `tokens`, stockés chiffrés ([ADR-0014](adr/0014-token-encryption.fr.md)).

Ce sont les contraintes qui portent les garanties, pas le code :

| Contrainte | Garantie |
|---|---|
| `hooks UNIQUE (workflow_id)` | Un hook par workflow, donc chaque workflow est interrogé depuis un seul curseur |
| `events UNIQUE (hook_id, external_event_id)` | La même issue GitHub vue par deux interrogations n'est stockée qu'une fois ([ADR-0015](adr/0015-hook-polling-and-deduplication.fr.md)) |
| `runs UNIQUE (event_id)` | Un événement lance au plus un run |
| `CHECK` sur `events.status`, `runs.status`, `runs.branch` | Seuls les états connus du moteur peuvent être écrits |
| `users CHECK (email = lower(email))` | Un seul compte par adresse, quelle que soit la casse |

### v2 : AuthTables

Seules les nouvelles tables et celle qu'elles référencent sont montrées ; les autres ne changent pas.

```mermaid
erDiagram
    users ||--o{ email_confirmations : "confirme avec"
    users ||--o{ sessions : "connecté en tant que"

    users {
        uuid id PK
        text email UK
    }
    email_confirmations {
        bytea token_hash PK "SHA-256, 32 octets"
        uuid user_id FK
        timestamptz expires_at "24 h"
        timestamptz created_at
    }
    sessions {
        uuid id PK
        uuid user_id FK
        bytea token_hash UK "SHA-256, 32 octets"
        timestamptz expires_at "7 jours"
        timestamptz created_at
    }
```

Les comptes locaux avaient besoin d'un lien de confirmation et d'une session après la connexion ([ADR-0016](adr/0016-local-auth.fr.md)). Seul le SHA-256 de chaque jeton est stocké, et un `CHECK (octet_length(token_hash) = 32)` refuse tout le reste : une copie de la base ne donne aucun jeton valide.

### v3 : RunNeedsReconnect

```mermaid
erDiagram
    runs {
        uuid id PK
        text status
        text branch
        jsonb steps
        text error
        text needs_reconnect "NOUVEAU : service à reconnecter, ou null"
    }
```

Quand une étape échoue parce que la connexion de l'utilisateur manque ou a été révoquée (pas d'abonnement, pas de refresh token, `invalid_grant`), le run enregistre le service, et les clients proposent de le reconnecter au lieu d'afficher une erreur brute (#190). Une seule colonne qui accepte `null` : la migration est instantanée et les anciens runs gardent `null`.

## Exemple de workflow : tri des bugs

Le workflow de démo de la persona (Inès, #260) : quand une issue dont le titre contient `critical` est ouverte sur le dépôt, prévenir l'équipe et répondre sur l'issue ; sinon, la poster dans le canal de tri. Il n'utilise que des nœuds disponibles sur `main`.

```mermaid
flowchart LR
    T["Déclencheur<br/>github.new_issue<br/>repo: ines/library"] --> C{"Condition<br/>trigger.title<br/>contains 'critical'"}
    C -- then --> A1["alert<br/>discord.post_message<br/>#alerts"]
    A1 --> A2["oncall<br/>gmail.send<br/>à la personne d'astreinte"]
    A2 --> A3["ack<br/>github.comment<br/>sur l'issue"]
    C -- else --> E1["triage<br/>discord.post_message<br/>#triage"]
```

### La définition stockée

Voici le `jsonb` stocké dans `workflows.definition`. Le format est celui de l'[ADR-0008](adr/0008-workflow-format.fr.md) ; son exemple utilise encore d'anciens noms de nœuds (`issue_opened`, `channel`), ceux ci-dessous sont ceux du registre de nœuds aujourd'hui (`GET /about.json`).

```json
{
  "version": 1,
  "trigger": {
    "id": "trigger",
    "service": "github",
    "action": "new_issue",
    "params": { "repo": "ines/library" }
  },
  "condition": {
    "left": "{{ trigger.title }}",
    "operator": "contains",
    "right": "critical"
  },
  "then": [
    {
      "id": "alert",
      "service": "discord",
      "reaction": "post_message",
      "params": {
        "channel_id": "1180000000000000001",
        "content": "Critical: {{ trigger.title }} {{ trigger.url }}"
      }
    },
    {
      "id": "oncall",
      "service": "gmail",
      "reaction": "send",
      "params": {
        "to": "oncall@example.com",
        "subject": "Critical issue #{{ trigger.number }}",
        "body": "{{ trigger.author }} opened {{ trigger.url }}"
      }
    },
    {
      "id": "ack",
      "service": "github",
      "reaction": "comment",
      "params": {
        "repo": "{{ trigger.repo }}",
        "issue_number": "{{ trigger.number }}",
        "body": "Thanks, the team has been alerted."
      }
    }
  ],
  "else": [
    {
      "id": "triage",
      "service": "discord",
      "reaction": "post_message",
      "params": {
        "channel_id": "1180000000000000002",
        "content": "New issue: {{ trigger.title }} {{ trigger.url }}"
      }
    }
  ]
}
```

### Comment les données circulent entre les étapes

Un chemin de clé `{{ id.path }}` lit la sortie du déclencheur ou d'une étape précédente de la même branche. Le serveur le résout juste avant l'exécution de l'étape. Quand toute la chaîne est un seul chemin de clé, la valeur garde son type : `issue_number` reçoit le nombre `42`, pas le texte `"42"`.

| Sortie du déclencheur (`github.new_issue`) | Valeur d'exemple | Lue par |
|---|---|---|
| `trigger.title` | `"Login crashes: critical"` | la condition, `alert.content`, `triage.content` |
| `trigger.url` | `"https://github.com/ines/library/issues/42"` | `alert.content`, `oncall.body`, `triage.content` |
| `trigger.number` | `42` | `oncall.subject`, `ack.issue_number` |
| `trigger.author` | `"octocat"` | `oncall.body` |
| `trigger.repo` | `"ines/library"` | `ack.repo` |

Chaque étape a aussi des sorties (`alert.id`, `oncall.thread_id`, `ack.url`…) qu'une étape suivante de la même branche pourrait lire. Une étape de `then` ne peut jamais lire une étape de `else`. Le serveur vérifie chaque chemin de clé à l'enregistrement du workflow et répond `400` si l'un pointe vers un champ qui n'existe pas : un workflow enregistré peut donc s'exécuter.

## De l'événement au run

Ce qui se passe quand quelqu'un ouvre l'issue #42 intitulée « Login crashes: critical » ([ADR-0015](adr/0015-hook-polling-and-deduplication.fr.md)) :

```mermaid
sequenceDiagram
    autonumber
    participant S as Scheduler des hooks
    participant DB as PostgreSQL
    participant GH as API GitHub
    participant E as Moteur de workflows
    participant X as Discord, Gmail, GitHub

    S->>DB: prend les hooks dus (FOR UPDATE SKIP LOCKED, bail de 60 s)
    S->>GH: liste les issues plus récentes que le curseur
    GH-->>S: issue #42
    S->>DB: une transaction : insère l'événement (doublons ignorés) + nouveau curseur
    S->>DB: événement pending → processing
    S->>E: run(workflow, événement)
    E->>DB: insère le run (status running, branch then)
    E->>X: alert, puis oncall, puis ack (arrêt au premier échec)
    E->>DB: enregistre les étapes après chacune, puis status succeeded ou failed
    S->>DB: événement → done, hook libéré (prochaine interrogation dans 10 s)
```

1. Toutes les 10 secondes, le scheduler prend les hooks dus. `SKIP LOCKED` et le bail permettent à plusieurs instances du serveur de se partager le travail sans prendre le même hook.
2. L'Action GitHub lit les issues plus récentes que son curseur. À la toute première interrogation, elle n'enregistre que son point de départ, pour que les anciennes issues ne déclenchent rien.
3. Les nouveaux événements et le nouveau curseur sont enregistrés ensemble ; si la même issue revient, `UNIQUE (hook_id, external_event_id)` l'écarte.
4. Pour chaque événement en attente, le moteur évalue la condition, choisit `then` ou `else` et exécute les étapes dans l'ordre. Après un échec, les étapes restantes sont enregistrées comme `skipped`.

### Le run enregistré

La ligne enregistrée dans `runs`, ici quand l'utilisateur n'avait pas connecté Gmail (`steps` est la colonne `jsonb`) :

```json
{
  "status": "failed",
  "branch": "then",
  "error": "Step oncall failed: The user is not subscribed to gmail.",
  "needs_reconnect": "gmail",
  "steps": [
    { "id": "alert", "service": "discord", "reaction": "post_message", "status": "succeeded",
      "startedAt": "2026-12-14T09:00:01.120Z", "finishedAt": "2026-12-14T09:00:01.480Z",
      "output": { "id": "1181000000000000042", "channel_id": "1180000000000000001" } },
    { "id": "oncall", "service": "gmail", "reaction": "send", "status": "failed",
      "startedAt": "2026-12-14T09:00:01.481Z", "finishedAt": "2026-12-14T09:00:01.502Z",
      "error": "The user is not subscribed to gmail.", "needsReconnect": "gmail" },
    { "id": "ack", "service": "github", "reaction": "comment", "status": "skipped",
      "startedAt": null, "finishedAt": null }
  ]
}
```

L'alerte Discord est partie ; le mail a échoué, donc le commentaire n'a pas été posté. L'historique des runs (`GET /workflows/{id}/runs`) montre chaque étape avec son statut, ses horaires et son erreur ; la liste des workflows montre `needsReconnect` du dernier run (v3), pour que le client puisse proposer « Reconnecter Gmail ». L'issue suivante exécute à nouveau toute la branche.
