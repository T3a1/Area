# Nodes (Actions and REActions)

Every Action and REAction is a **node**: a class implementing the interface in
[`node.types.ts`](node.types.ts). The engine and the hook scheduler only use
that interface and the [`NodeRegistry`](node-registry.service.ts); they never
import a service directly (ENG-EXT).

| File                       | Role                                                                                                        |
| -------------------------- | ----------------------------------------------------------------------------------------------------------- |
| `node.types.ts`            | The interface: `ActionNode` (`poll`) and `ReactionNode` (`execute`)                                         |
| `node-schema.ts`           | Parameter and output schemas ([ADR-0011](../../../docs/adr/0011-node-schema-format.md)) and their validator |
| `node-registry.service.ts` | Lookup by kind + service + name, param validation                                                           |
| `nodes.list.ts`            | **The only list of nodes.** Nothing is loaded dynamically                                                   |
| `nodes.module.ts`          | Builds each node as a Nest provider and fills the registry at start-up                                      |

## The interface

Every node declares:

- `kind`: `'action'` or `'reaction'`;
- `service` and `name`: ids used in the workflow (`"service": "discord", "reaction": "post_message"`), matching `^[a-z][a-z0-9_]*$`;
- `description`: one sentence, shown in `about.json`;
- `params`: schema of the step's `params`, checked when a workflow is saved;
- `output`: schema of what the node produces; key paths (`{{ trigger.title }}`) can only read fields declared here.

Then:

- an **Action** implements `poll(params, cursor, context)`. It returns the new events since `cursor`, each with an `externalId` (the hook deduplicates on it) and a `payload` that matches `output`, plus the next cursor. On the first poll (`cursor === null`), it returns no event, only the starting cursor;
- a **REAction** implements `execute(params, context)`. It receives params with key paths already resolved, returns an output that matches `output`, and throws to fail the step.

Schemas use only `type`, `description`, `properties`, `required`, `items`,
`enum` and `format` (ADR-0011). Any other keyword, a duplicate node or a bad id
stops the server at start-up with the node's name in the error.

## Adding a node

1. Write the class next to its service, e.g. `server/src/services/discord/post-message.reaction.ts`,
   decorated with `@Injectable()` so it can inject what it needs (HTTP client, OAuth tokens).
   [`testing/echo.reaction.ts`](testing/echo.reaction.ts) is a minimal example.
2. Add the class to `NODE_CLASSES` in [`nodes.list.ts`](nodes.list.ts).

That's all: the node is now in the registry and in `about.json` (M09). Add a test
that runs the node and validates an example of its params against its schema.
