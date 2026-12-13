import type { ObjectSchema } from './node-schema.js';

/**
 * The node interface (ENG-EXT, ADR-0008). Every Action and REAction is a
 * class implementing `ActionNode` or `ReactionNode`, listed in `nodes.list.ts`.
 * The engine only knows this interface, never a concrete service.
 */

/** What the engine gives a node when it runs. Grows with the auth modules. */
export interface NodeContext {
  /** Owner of the workflow the node runs for. */
  userId: string;
}

/**
 * How the clients show a service. Declared once per service (e.g.
 * `services/github/github.info.ts`) and referenced by each of its nodes.
 */
export interface ServiceInfo {
  /** Service id: the same value as the node's `service`. */
  readonly name: string;
  /** Human name, e.g. `"GitHub"`. */
  readonly displayName: string;
  /** PNG file name in `server/static/services/`, e.g. `"github.png"`. */
  readonly icon: string;
  /** Brand color, `#rrggbb`. */
  readonly color?: string;
}

interface NodeBase {
  /** Service id, as in the workflow (`github`, `discord`): `^[a-z][a-z0-9_]*$`. */
  readonly service: string;
  /** Action or REAction id inside the service: `^[a-z][a-z0-9_]*$`. */
  readonly name: string;
  /**
   * Human name, e.g. `"New issue"`. Every node of `nodes.list.ts` declares it
   * (checked by a test); `about.json` falls back to `name` otherwise.
   */
  readonly displayName?: string;
  /**
   * Display info of the service. Every node of `nodes.list.ts` declares it
   * (checked by a test); `about.json` falls back to the service id and a
   * default icon otherwise.
   */
  readonly serviceInfo?: ServiceInfo;
  /** One sentence shown in `about.json` and in the builder. */
  readonly description: string;
  /** Schema of the step's `params` (ADR-0011). */
  readonly params: ObjectSchema;
  /**
   * Schema of what the node produces: the trigger payload for an Action,
   * the step output for a REAction. Key paths can only read declared fields.
   */
  readonly output: ObjectSchema;
}

/** One new event found by an Action. */
export interface NodeEvent<O = Record<string, unknown>> {
  /** The event's id at the service: deduplicated per hook (`events` table). */
  externalId: string;
  /** The trigger output, matching the node's `output` schema. */
  payload: O;
}

export interface PollResult<O = Record<string, unknown>> {
  /** New events since `cursor`, oldest first. */
  events: NodeEvent<O>[];
  /** Cursor stored on the hook and given back at the next poll. */
  cursor: Record<string, unknown> | null;
}

/** An Action: polled by the hook scheduler (M12). */
export interface ActionNode<
  P = Record<string, unknown>,
  O = Record<string, unknown>,
> extends NodeBase {
  readonly kind: 'action';
  /**
   * Returns the events that happened since `cursor` (`null` on the first poll:
   * return no event, only the starting cursor, so old items don't fire).
   */
  poll(
    params: P,
    cursor: Record<string, unknown> | null,
    context: NodeContext,
  ): Promise<PollResult<O>>;
}

/** A REAction: run by the engine (M11) with its key paths already resolved. */
export interface ReactionNode<
  P = Record<string, unknown>,
  O = Record<string, unknown>,
> extends NodeBase {
  readonly kind: 'reaction';
  /** Does the work and returns an output matching the `output` schema. Throws to fail the step. */
  execute(params: P, context: NodeContext): Promise<O>;
}

export type AreaNode = ActionNode<any, any> | ReactionNode<any, any>;
export type NodeKind = AreaNode['kind'];

/**
 * Thrown by a node when the user's connection to its service is missing,
 * expired or revoked: only reconnecting the service can fix it. The engine
 * records `service` on the run so clients can offer to reconnect (#190).
 */
export class ReconnectRequiredError extends Error {
  /** HTTP-like status, like the services' own API errors. */
  readonly status = 401;

  constructor(
    readonly service: string,
    message = `The connection to ${service} is missing or expired`,
  ) {
    super(message);
    this.name = 'ReconnectRequiredError';
  }
}
