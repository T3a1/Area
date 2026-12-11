# 0008. Workflow definition format and engine model

- **Status**: Accepted
- **Date**: 2026-12-07
- **Why this deserves a record**: the workflow JSON is a shared contract between the server, the web builder and the mobile client, and the engine's behaviour (branches, data passing, failures) follows from it.

## Context
A workflow is "when this Action happens, run these REActions, optionally through a condition". The format is stored in `JSONB` ([ADR-0003](0003-persistence.md)) and read by three parts: the server validates and runs it (M10, M11), the web builder edits it (M19, F11), and the mobile client lists it (M24).

Forces for this project:

- **Engine scope is frozen at "linear + 1 condition"** ([WBS risks](../../planning/project-wbs.md)): M11 is on the critical path, so the engine must stay small.
- **The number of reactions must not be capped by the structure** ([architecture questions](../plan/architecture-questions.md)): the demo workflow needs at least 4 reactions (F12).
- **The demo workflow needs an `else` branch and data from earlier steps** ([services catalogue](../plan/services-catalogue.md), bug triage): `{{ trigger.title }}` and `{{ node_3.start }}`, and its condition reads "title **or** labels contain `critical`".
- **The format is validated on save**: `JSONB` is not constrained by the database, so the server validator is the only guard.
- **No hidden cost for the clients**: the web key-path picker must be able to list what a node can reference without evaluating an expression language.

Evidence: the persistence spike stored 2 to 7 node workflows as a flat list of typed nodes ([`spikes/db-postgresql/workflows.fixture.js`](../../spikes/db-postgresql/workflows.fixture.js)). The back-end spike's DTO only had `trigger` + `reactions` with no data mapping ([`spikes/backend-nestjs/src/workflows/workflow.dto.ts`](../../spikes/backend-nestjs/src/workflows/workflow.dto.ts)).

## Alternatives considered
- **Graph of nodes and edges** (the shape React Flow uses): the most general, and closest to a visual editor. Rejected for the MVP because the server would need cycle, reachability and join checks, and the engine a scheduler, which is more work on M11, the critical path, for workflows we do not need yet. Still possible later as format version 2.
- **Flat ordered list of typed nodes** (`trigger`, `condition`, `reaction` in one array, as in the persistence spike): simple to store, but the condition's position is ambiguous (what runs before it? can there be two?), and there is no clean way to express an `else` branch. Rejected.
- **An expression language for data mapping** (JSONata, JSONPath, a template engine like Handlebars): powerful, but it adds a dependency on the server and on both clients, makes save-time validation partial (an expression is only checked by running it), and makes the key-path picker harder. Rejected: we only need "read a value from an earlier step".

## Decision
**One JSON document per workflow, with one trigger, at most one condition, and two ordered lists of reactions (`then`, `else`). Data moves between steps through `{{ … }}` key paths that we resolve ourselves, with no templating library.**

### Format (version 1)
```json
{
  "version": 1,
  "trigger": {
    "id": "trigger",
    "service": "github",
    "action": "issue_opened",
    "params": { "repository": "team/area" }
  },
  "condition": {
    "any": [
      { "left": "{{ trigger.title }}", "operator": "contains", "right": "critical" },
      { "left": "{{ trigger.labels }}", "operator": "contains", "right": "critical" }
    ]
  },
  "then": [
    { "id": "alert", "service": "discord", "reaction": "post_message",
      "params": { "channel": "alerts", "content": "Bug: {{ trigger.title }} {{ trigger.url }}" } },
    { "id": "meeting", "service": "google_calendar", "reaction": "create_event",
      "params": { "title": "Fix {{ trigger.title }}", "start": "tomorrow 10:00" } },
    { "id": "ack", "service": "github", "reaction": "comment_issue",
      "params": { "issue": "{{ trigger.number }}", "body": "Acknowledged, scheduled for {{ meeting.start }}" } }
  ],
  "else": [
    { "id": "todo", "service": "microsoft_todo", "reaction": "create_task",
      "params": { "title": "Look at {{ trigger.title }}" } }
  ]
}
```

- `version`: integer, `1` for this record. A future format bumps it and the server migrates stored workflows.
- `trigger`: exactly one. Its `id` is always `"trigger"`. `service` + `action` name an Action from the node registry (`about.json`), and `params` are its configuration.
- `condition`: `null` (always run `then`), a single comparison `{ left, operator, right }`, or one group `{ "all": [comparisons] }` / `{ "any": [comparisons] }`. Groups are not nested.
- Operators: `equals`, `not_equals`, `contains` (substring for strings, element for arrays), `exists`, `gt`, `lt`. `right` is absent for `exists`.
- `then`, `else`: ordered lists of reaction steps. `then` holds at least one step, `else` can be empty. Each step has an `id` (`^[a-z][a-z0-9_]*$`, unique in the workflow, not `trigger`), `service` + `reaction` from the node registry, and `params`.

### Key paths
- Syntax: `{{ <id>.<path> }}`, where `<id>` is `trigger` or a step id and `<path>` is dot-separated (`trigger.labels.0` for an array index).
- Allowed in string values of `params` and in `left`/`right` of a comparison.
- Scope: a step can reference `trigger` and the steps **before it in the same list**. A `then` step cannot read an `else` step, and the reverse is also forbidden.
- Substitution: if the whole string is one placeholder, the value keeps its JSON type (number, array, object); otherwise it is converted to text inside the string.
- In a condition, a key path that resolves to nothing does not fail the run: its comparison is false (`exists` tells whether the value is there). `gt` and `lt` compare numbers; a string holding a number (`"42"`) counts as one, anything else makes the comparison false.

### Save-time validation (M10)
Rejected with `400` and the JSON path of each error:
- unknown `version`, service, Action or REAction, or `params` that do not match the node's parameter schema in the registry;
- duplicate or invalid step ids, an empty `then`, a nested condition group, an unknown operator;
- a key path whose `<id>` is out of scope, or whose `<path>` is not in the output schema the registry declares for that node;
- more than 50 steps in one list (a guard for the engine, not a product limit).

### Engine model (M11)
One trigger event creates one **run**:
1. The engine reads the workflow definition as it is when the run starts.
2. It evaluates the condition on the trigger output. The branch is `then` if the condition is `null` or true, `else` otherwise (an empty `else` ends the run as `succeeded` with no steps).
3. It runs the steps of the chosen branch **one after another**, resolving key paths just before each step and storing each step's output under its `id`.
4. It **stops at the first failed step**: the remaining steps are marked `skipped` and the run is `failed`. A key path that resolves to nothing at runtime fails its step.
5. The run record stores the event, the branch taken, and one entry per step (`id`, status, start and end time, output or error). This is what the web history (M20) and mobile runs (M24) show.

Retries and backoff are out of this record (ENG-RETRY, F05). The MVP engine runs both `then` and `else`. The MVP builder (M19) may expose `then` only; `else` and condition groups come with builder v2 (F11) without a format change.

## Consequences
- ➕ No structural limit on reactions: the demo's 4+ reactions and its `else` branch fit version 1.
- ➕ Save-time validation is complete: every key path is checked against the registry, so the builder can show errors before a run.
- ➕ The web key-path picker can list what a step can reference from the registry's output schemas, with no evaluation.
- ➕ No new library: the resolver and the condition evaluator are a few dozen lines on the server, easy to unit-test.
- ➕ `version` leaves room for a graph format (version 2) without breaking stored workflows.
- ➖ No parallel branches, no nested conditions, no loops, no condition after a reaction: accepted for the MVP and the final defense; a user needing them makes two workflows.
- ➖ The node registry must declare an output schema for every Action and REAction, or key paths to it cannot be validated: extra work on every service (M13, F03).
- ➖ Stopping at the first failure means one flaky REAction blocks the steps after it until ENG-RETRY (F05) is in place.
- ➖ `JSONB` still does not constrain the content: a workflow written to the database outside the API skips validation.
