# How to contribute: add an Action or a REAction

> 🇫🇷 Version française : [HOWTOCONTRIBUTE.fr.md](HOWTOCONTRIBUTE.fr.md)

AREA is extensible by design (ENG-EXT): every Action and REAction is a **node**, a class
implementing one interface. The engine and the hook scheduler only know that interface and the
node registry; they never import a service directly. Adding a node therefore touches **only the
node's own files and one line in the list of nodes**, and the new node appears in `about.json`
and in both clients without any other catalogue to update.

Reference: the node interface in [`server/src/nodes/node.types.ts`](server/src/nodes/node.types.ts),
its detailed description in [`server/src/nodes/README.md`](server/src/nodes/README.md), and the
decisions [ADR-0008](docs/adr/0008-workflow-format.md) (workflow format and engine model) and
[ADR-0011](docs/adr/0011-node-schema-format.md) (parameter and output schemas).

## What a node is

| Kind | Method | Called by | Must return |
|---|---|---|---|
| **Action** (`kind: 'action'`) | `poll(params, cursor, context)` | the hook scheduler, at each tick | the new events since `cursor` (each with an `externalId` and a `payload`), and the next cursor |
| **REAction** (`kind: 'reaction'`) | `execute(params, context)` | the workflow engine, with key paths already resolved | an output matching the node's `output` schema; throw to fail the step |

Every node also declares:

- `service` and `name`: the ids used in a workflow (`"service": "discord", "reaction": "post_message"`),
  matching `^[a-z][a-z0-9_]*$`;
- `displayName` and `description`: shown by `about.json` and the clients;
- `serviceInfo`: the service's display info, declared once per service;
- `params`: the schema of the step's parameters, checked when a workflow is saved;
- `output`: the schema of what the node produces. Key paths such as `{{ trigger.title }}` can only
  read fields declared here.

Schemas only use `type`, `description`, `properties`, `required`, `items`, `enum` and `format`
(ADR-0011). A bad schema, a bad id or a duplicate node **stops the server at start-up** with the
node's name in the error: a broken node never reaches a running workflow.

## Rules an Action must follow

- **First poll** (`cursor === null`): return **no event**, only the starting cursor, so that items
  older than the workflow never fire it.
- **`externalId`**: stable and unique for one event at the service (an issue id, a message id…).
  The hook deduplicates on it (`UNIQUE (hook_id, external_event_id)`, ADR-0015): returning the same
  event twice is harmless, giving two events the same id loses one.
- **Events oldest first**, and a cursor that lets the next poll start after the last one.

## Add a node to an existing service

Worked example: a `timer.now` REAction that returns the current time. It needs no account, so it
can be added and tried live.

### 1. Write the class next to its service

`server/src/nodes/services/timer/now.reaction.ts`:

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

A node that calls a service's API injects that service's client through its constructor
(for example `GithubApi` in [`comment.reaction.ts`](server/src/nodes/services/github/comment.reaction.ts)).
When the user's connection is missing or expired, throw `ReconnectRequiredError` (from
`node.types.ts`): the run records which service to reconnect and the clients offer it.

### 2. Register it

Add the class to `NODE_CLASSES` in [`server/src/nodes/nodes.list.ts`](server/src/nodes/nodes.list.ts).
This list is the **only** place a node is registered; nothing is loaded dynamically.

```ts
import { TimerNowReaction } from './services/timer/now.reaction.js';
// …
export const NODE_CLASSES: Type<AreaNode>[] = [
  // …
  TimerEveryAction,
  TimerNowReaction,
];
```

### 3. Test it

Add `now.reaction.spec.ts` next to the node. At least: the schemas are valid, an example of
params passes validation, and the output of a run matches the `output` schema.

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

Then, in `server/`:

```bash
npm run lint && npm test
```

The registry tests also check every node of `nodes.list.ts` (display name, service info, icon):
they fail if the new node is incomplete.

### 4. See it in the product

```bash
docker compose up -d --build server
curl -s http://localhost:8080/about.json
```

The node is listed under its service in `about.json`, and the web builder and the mobile app show
it on their next load: neither client has its own list of nodes.

**That's all.** The commit touches only the node, its test and `nodes.list.ts`.

## Add a new service

Same steps, plus, before step 1:

- `server/src/nodes/services/<service>/<service>.info.ts`: its `ServiceInfo` (`name`, `displayName`,
  `icon`, optional `color` as `#rrggbb`). Every node of the service references this one object.
- Its logo `server/static/services/<service>.png`: a 128×128 PNG, white glyph on a rounded square in
  the brand color (the existing logos come from [Simple Icons](https://simpleicons.org), CC0).
  The server refuses to start if a declared icon is missing.
- If the service has an API client shared by its nodes (`<service>-api.ts`), add it to
  `SERVICE_PROVIDERS` in [`service-providers.ts`](server/src/nodes/services/service-providers.ts).
- If the user must connect an account (OAuth2), the OAuth provider is part of the auth module
  (owned by David): open a request with `/ask auth-infra` instead of editing it. `about.json` then
  reports `needs_subscription: true` for the service.
- Any secret (client id, API key, bot token) comes from the environment only: add it to
  `.env.example` with a description and a harmless placeholder, and pass it to the `server`
  service in `docker-compose.yml`. Never commit a real value; gitleaks scans every PR.

## Contribution rules

The general process (issues, branches, reviews, commit messages) is in [`WORKFLOW.md`](WORKFLOW.md).
For a node:

- one issue per node or per service, branch `feat/server-<issue>-<short>`;
- Conventional Commits, e.g. `feat(server): add the timer.now reaction (#<issue>)`;
- CI (lint, tests, build, gitleaks) must be green, and one approval is needed to merge to `main`;
- a node that changes the engine, the registry or the workflow format is no longer "just a node":
  it needs an ADR first.
