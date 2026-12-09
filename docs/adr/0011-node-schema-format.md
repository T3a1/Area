# 0011. Node parameter and output schema format

- **Status**: Proposed
- **Date**: 2026-12-09
- **Why this deserves a record**: every Action and REAction declares its schemas in this format, and the format leaves the server through `about.json`, so the web builder and the mobile client depend on it.

## Context
[ADR-0008](0008-workflow-format.md) requires each node in the registry (M08, #65) to declare:

- a **parameter schema**: the `params` of a step are checked against it when a workflow is saved (M10b);
- an **output schema**: a key path such as `{{ trigger.labels.0 }}` is valid only if its path exists in the output schema of the node it points to.

ADR-0008 does not say in what format these schemas are written. The format is read in four places:

1. **The save-time validator** (M10b): it returns `400` with the JSON path of each error.
2. **`about.json`** (M09): the registry is the only catalogue (ENG-EXT: "a new Action/REAction appears in `about.json` without a second catalogue"), so the schemas must serialize to plain JSON.
3. **The web builder** (M19, F11): it renders a form from the parameter schema and lists what the key-path picker can reference from the output schemas, without running any code.
4. **Node authors**: four students write the nodes (M13, F03), and ENG-EXT asks for a trivial node to be added live during the defense, so writing a schema must be quick and hard to get wrong.

Other constraints: the MVP defense is on 14/12, so the format must not need a long integration; the server already validates request DTOs with `class-validator` ([ADR-0002](0002-backend-framework.md)) and publishes OpenAPI 3.0 ([ADR-0009](0009-openapi-client-generator.md)), whose schema objects are a JSON Schema dialect.

Candidates checked on npm on 2026-12-09: `ajv` 8.20.0 (MIT, 4 dependencies), `zod` 4.6.7 (MIT, no dependencies, has `z.toJSONSchema()`), `@sinclair/typebox` 0.34.52 (MIT, no dependencies). No spike covered this question.

## Alternatives considered
- **Full JSON Schema validated with `ajv`**: the standard, and the fastest validator. Rejected for the MVP: the full language (`$ref`, `oneOf`/`anyOf`, `if`/`then`, `patternProperties`) lets a node declare schemas the web form and the key-path picker cannot render, so we would have to restrict it anyway. `ajv`'s error paths would also have to be translated into the workflow paths ADR-0008 asks for. Because our format is a subset of JSON Schema, swapping our validator for `ajv` later does not change any node.
- **`zod` schemas in code**: very good TypeScript ergonomics. Rejected because the schema becomes code and `about.json` would depend on the output of `z.toJSONSchema()`, which we don't control (for example `anyOf` for optional or nullable values). It would also add a second validation library next to `class-validator`.
- **`@sinclair/typebox`**: builds plain JSON Schema objects and infers the TypeScript type from them, which removes drift between a node's schema and its TS types. Rejected for the MVP as a new dependency for a gain we can live without. It is the first option to reconsider if that drift causes bugs, and it produces the same objects as this format.
- **`class-validator` DTO classes per node**: already in the stack. Rejected because classes don't serialize to `about.json` without reflection plumbing, and an output schema is not something we validate at request time.

## Decision
**A node's parameter and output schemas are plain JSON objects written in a small subset of JSON Schema. A validator of our own in `server/src/nodes/` checks them, with no new library.**

### Allowed keywords
| Keyword | Where | Meaning |
|---|---|---|
| `type` | every schema, required | `string`, `number`, `integer`, `boolean`, `array` or `object` (one type, not a list) |
| `description` | every schema | text shown in the builder and in `about.json` |
| `properties` | `object` | its fields; unknown fields are rejected in `params` |
| `required` | `object` | names of mandatory fields (all others are optional) |
| `items` | `array` | the schema of every element |
| `enum` | `string`, `number`, `integer` | allowed values |
| `format` | `string` | informative only (`uri`, `date-time`, `email`): shown to the user, not checked in the MVP |

Any other keyword is refused when the registry starts, so a node with an unsupported schema crashes the server at start-up instead of failing later.

### Rules
- The root of a parameter schema and of an output schema is always `{ "type": "object", ... }`. A node with no parameters declares `{ "type": "object", "properties": {} }`.
- Example of a node: `params: { type: 'object', required: ['channel', 'content'], properties: { channel: { type: 'string', description: 'Channel name' }, content: { type: 'string' } } }`.
- Errors have the form `{ path, message }`, where `path` is a dot path from the workflow root (`then.0.params.channel`). M10b uses it as-is in the `400` response.
- **Key paths in `params`** ([ADR-0008](0008-workflow-format.md)): a string containing text and placeholders is valid only where the schema expects a `string`. A string that is a single placeholder (`"{{ trigger.number }}"`) keeps the type of the value it reads. It is valid if the output schema of the referenced node declares that path with the expected `type`, and `integer` is accepted where `number` is expected.
- **Output schemas** list every field a key path may read. A field that is not declared cannot be referenced, even if the service returns it.
- `about.json` publishes the schemas unchanged.

## Consequences
- ➕ No new dependency, and a validator of about a hundred lines that is easy to unit-test.
- ➕ The schemas are plain data: `about.json`, the web form and the key-path picker use them without running any code.
- ➕ The format is valid JSON Schema and can be embedded in the OpenAPI document, so we can switch to `ajv` or TypeBox later without changing any node.
- ➕ Error paths are produced directly in the workflow-path format M10b needs.
- ➖ A node's TypeScript types for its params and output are written by hand next to the schema and can drift from it. We accept this for the MVP; every node test validates an example of its params against its schema, and TypeBox is the fallback if that is not enough.
- ➖ No unions, no `null`, no shared definitions: a parameter that can be "a string or a number" must pick one type. We accept this for the MVP nodes; a later need is added as a new keyword through an amendment of this record.
- ➖ `format` is not checked, so a bad URL or date is only caught when the node runs.
