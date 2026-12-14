# Contribuer : ajouter une Action ou une REAction

> 🇬🇧 English version: [HOWTOCONTRIBUTE.md](HOWTOCONTRIBUTE.md)

AREA est extensible par construction (ENG-EXT) : chaque Action et chaque REAction est un **nœud**,
une classe qui implémente une seule interface. Le moteur et le scheduler des hooks ne connaissent
que cette interface et le registre des nœuds ; ils n'importent jamais un service directement.
Ajouter un nœud ne touche donc **que les fichiers du nœud et une ligne de la liste des nœuds**, et
le nouveau nœud apparaît dans `about.json` et dans les deux clients sans autre catalogue à mettre
à jour.

Références : l'interface des nœuds dans [`server/src/nodes/node.types.ts`](server/src/nodes/node.types.ts),
sa description détaillée dans [`server/src/nodes/README.md`](server/src/nodes/README.md), et les
décisions [ADR-0008](docs/adr/0008-workflow-format.fr.md) (format des workflows et modèle du
moteur) et [ADR-0011](docs/adr/0011-node-schema-format.fr.md) (schémas des paramètres et des
sorties).

## Ce qu'est un nœud

| Type | Méthode | Appelée par | Doit renvoyer |
|---|---|---|---|
| **Action** (`kind: 'action'`) | `poll(params, cursor, context)` | le scheduler des hooks, à chaque tick | les nouveaux événements depuis `cursor` (chacun avec un `externalId` et un `payload`), et le cursor suivant |
| **REAction** (`kind: 'reaction'`) | `execute(params, context)` | le moteur de workflows, avec les key paths déjà résolus | une sortie conforme au schéma `output` du nœud ; lever une erreur fait échouer l'étape |

Chaque nœud déclare aussi :

- `service` et `name` : les identifiants utilisés dans un workflow
  (`"service": "discord", "reaction": "post_message"`), au format `^[a-z][a-z0-9_]*$` ;
- `displayName` et `description` : affichés par `about.json` et les clients ;
- `serviceInfo` : les infos d'affichage du service, déclarées une seule fois par service ;
- `params` : le schéma des paramètres de l'étape, vérifié à l'enregistrement d'un workflow ;
- `output` : le schéma de ce que le nœud produit. Les key paths comme `{{ trigger.title }}` ne
  peuvent lire que les champs déclarés ici.

Les schémas n'utilisent que `type`, `description`, `properties`, `required`, `items`, `enum` et
`format` (ADR-0011). Un schéma invalide, un identifiant invalide ou un nœud en double **empêche le
serveur de démarrer**, avec le nom du nœud dans l'erreur : un nœud cassé n'atteint jamais un
workflow en cours d'exécution.

## Règles pour une Action

- **Premier poll** (`cursor === null`) : ne renvoyer **aucun événement**, seulement le cursor de
  départ, pour que les éléments antérieurs au workflow ne le déclenchent jamais.
- **`externalId`** : stable et unique pour un événement du service (un id d'issue, de message…).
  Le hook déduplique dessus (`UNIQUE (hook_id, external_event_id)`, ADR-0015) : renvoyer deux fois
  le même événement est sans effet, donner le même id à deux événements en fait perdre un.
- **Événements du plus ancien au plus récent**, et un cursor qui permet au poll suivant de
  reprendre après le dernier.

## Ajouter un nœud à un service existant

Exemple complet : une REAction `timer.now` qui renvoie l'heure actuelle. Elle ne demande aucun
compte, donc on peut l'ajouter et l'essayer en direct.

### 1. Écrire la classe à côté de son service

`server/src/nodes/services/timer/now.reaction.ts` :

```ts
import { Injectable } from '@nestjs/common';
import type { ObjectSchema } from '../../node-schema.js';
import type { ReactionNode } from '../../node.types.js';
import { TIMER } from './timer.info.js';

interface NowOutput {
  time: string;
}

@Injectable()
export class TimerNowReaction implements ReactionNode<
  Record<string, never>,
  NowOutput
> {
  readonly kind = 'reaction';
  readonly service: string = TIMER.name;
  readonly serviceInfo = TIMER;
  readonly name: string = 'now';
  readonly displayName = 'Current time';
  readonly description = 'Returns the current time.';

  readonly params: ObjectSchema = { type: 'object', properties: {} };

  readonly output: ObjectSchema = {
    type: 'object',
    properties: {
      time: { type: 'string', format: 'date-time', description: 'Now' },
    },
  };

  execute(): Promise<NowOutput> {
    return Promise.resolve({ time: new Date().toISOString() });
  }
}
```

Un nœud qui appelle l'API d'un service injecte le client de ce service par son constructeur
(par exemple `GithubApi` dans [`comment.reaction.ts`](server/src/nodes/services/github/comment.reaction.ts)).
Quand la connexion de l'utilisateur manque ou a expiré, lever `ReconnectRequiredError` (dans
`node.types.ts`) : le run enregistre le service à reconnecter et les clients le proposent.

### 2. L'enregistrer

Ajouter la classe à `NODE_CLASSES` dans [`server/src/nodes/nodes.list.ts`](server/src/nodes/nodes.list.ts).
Cette liste est le **seul** endroit où un nœud est enregistré ; rien n'est chargé dynamiquement.

```ts
import { TimerNowReaction } from './services/timer/now.reaction.js';
// …
export const NODE_CLASSES: Type<AreaNode>[] = [
  // …
  TimerEveryAction,
  TimerNowReaction,
];
```

### 3. Le tester

Ajouter `now.reaction.spec.ts` à côté du nœud. Au minimum : les schémas sont valides, un exemple
de paramètres passe la validation, et la sortie d'une exécution respecte le schéma `output`.

```ts
import { checkSchema, validateValue } from '../../node-schema.js';
import { TimerNowReaction } from './now.reaction.js';

describe('timer.now', () => {
  const node = new TimerNowReaction();

  it('declares valid schemas', () => {
    expect(checkSchema(node.params, 'params')).toEqual([]);
    expect(checkSchema(node.output, 'output')).toEqual([]);
    expect(validateValue(node.params, {}, 'params')).toEqual([]);
  });

  it('returns an output matching its schema', async () => {
    const output = await node.execute();
    expect(validateValue(node.output, output, 'output')).toEqual([]);
  });
});
```

Puis, dans `server/` :

```bash
npm run lint && npm test
```

Les tests du registre vérifient aussi chaque nœud de `nodes.list.ts` (nom affiché, infos du
service, logo) : ils échouent si le nouveau nœud est incomplet.

### 4. Le voir dans le produit

```bash
docker compose up -d --build server
curl -s http://localhost:8080/about.json
```

Le nœud apparaît sous son service dans `about.json`, et le builder web comme l'application mobile
l'affichent au prochain chargement : aucun des deux clients n'a sa propre liste de nœuds.

**C'est tout.** Le commit ne touche que le nœud, son test et `nodes.list.ts`.

## Ajouter un nouveau service

Mêmes étapes, avec en plus, avant l'étape 1 :

- `server/src/nodes/services/<service>/<service>.info.ts` : son `ServiceInfo` (`name`,
  `displayName`, `icon`, et `color` optionnelle au format `#rrggbb`). Tous les nœuds du service
  référencent ce même objet.
- Son logo `server/static/services/<service>.png` : un PNG de 128×128, pictogramme blanc sur un
  carré arrondi à la couleur de la marque (les logos existants viennent de
  [Simple Icons](https://simpleicons.org), CC0). Le serveur refuse de démarrer si un logo déclaré
  manque.
- Si le service a un client d'API partagé par ses nœuds (`<service>-api.ts`), l'ajouter à
  `SERVICE_PROVIDERS` dans [`service-providers.ts`](server/src/nodes/services/service-providers.ts).
- Si l'utilisateur doit connecter un compte (OAuth2), le fournisseur OAuth fait partie du module
  d'authentification (responsable : David) : ouvrir une demande avec `/ask auth-infra` au lieu de
  le modifier. `about.json` indique alors `needs_subscription: true` pour le service.
- Tout secret (client id, clé d'API, token de bot) vient uniquement de l'environnement : l'ajouter
  à `.env.example` avec une description et une valeur factice sans danger, et le passer au service
  `server` dans `docker-compose.yml`. Ne jamais committer une vraie valeur : gitleaks analyse
  chaque PR.

## Règles de contribution

Le processus général (issues, branches, reviews, messages de commit) est décrit dans
[`WORKFLOW.md`](WORKFLOW.md). Pour un nœud :

- une issue par nœud ou par service, branche `feat/server-<issue>-<court>` ;
- Conventional Commits, par exemple `feat(server): add the timer.now reaction (#<issue>)` ;
- la CI (lint, tests, build, gitleaks) doit être verte, et une approbation est nécessaire pour
  merger sur `main` ;
- un nœud qui modifie le moteur, le registre ou le format des workflows n'est plus « juste un
  nœud » : il faut d'abord une ADR.
