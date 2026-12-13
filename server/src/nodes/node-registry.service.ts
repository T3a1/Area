import { Inject, Injectable } from '@nestjs/common';
import { checkSchema, validateValue, type SchemaError } from './node-schema.js';
import type {
  ActionNode,
  AreaNode,
  NodeKind,
  ReactionNode,
  ServiceInfo,
} from './node.types.js';

/** Injection token for the list of node instances built from `nodes.list.ts`. */
export const NODES = Symbol('NODES');

const ID = /^[a-z][a-z0-9_]*$/;
const COLOR = /^#[0-9a-f]{6}$/i;
const ICON = /^[a-z0-9_-]+\.png$/;

function keyOf(kind: NodeKind, service: string, name: string): string {
  return `${kind}:${service}.${name}`;
}

/**
 * Holds every Action and REAction. Filled once at start-up from the static
 * list in `nodes.list.ts`; an invalid or duplicate node stops the server.
 */
@Injectable()
export class NodeRegistry {
  private readonly nodes = new Map<string, AreaNode>();
  private readonly infos = new Map<string, ServiceInfo>();

  constructor(@Inject(NODES) nodes: AreaNode[]) {
    for (const node of nodes) this.register(node);
  }

  private register(node: AreaNode): void {
    const label = `${node.kind} ${node.service}.${node.name}`;
    if (node.kind !== 'action' && node.kind !== 'reaction') {
      throw new Error(`Node ${label}: kind must be "action" or "reaction"`);
    }
    if (!ID.test(node.service) || !ID.test(node.name)) {
      throw new Error(`Node ${label}: service and name must match ${ID}`);
    }
    const errors = [
      ...this.checkRoot(node.params, 'params'),
      ...this.checkRoot(node.output, 'output'),
    ];
    if (errors.length > 0) {
      const details = errors.map((e) => `${e.path}: ${e.message}`).join('; ');
      throw new Error(`Node ${label}: invalid schema (${details})`);
    }
    if (node.displayName !== undefined && node.displayName.trim() === '') {
      throw new Error(`Node ${label}: displayName must not be empty`);
    }
    const key = keyOf(node.kind, node.service, node.name);
    if (this.nodes.has(key)) {
      throw new Error(`Node ${label} is registered twice`);
    }
    if (node.serviceInfo)
      this.registerInfo(label, node.service, node.serviceInfo);
    this.nodes.set(key, node);
  }

  /** Checks a node's service info and that every node of the service agrees. */
  private registerInfo(
    label: string,
    service: string,
    info: ServiceInfo,
  ): void {
    if (info.name !== service) {
      throw new Error(
        `Node ${label}: serviceInfo.name "${info.name}" differs from service`,
      );
    }
    if (info.displayName.trim() === '') {
      throw new Error(
        `Node ${label}: serviceInfo.displayName must not be empty`,
      );
    }
    if (!ICON.test(info.icon)) {
      throw new Error(`Node ${label}: serviceInfo.icon must match ${ICON}`);
    }
    if (info.color !== undefined && !COLOR.test(info.color)) {
      throw new Error(`Node ${label}: serviceInfo.color must match ${COLOR}`);
    }
    const known = this.infos.get(service);
    if (!known) {
      this.infos.set(service, info);
    } else if (
      known.displayName !== info.displayName ||
      known.icon !== info.icon ||
      known.color !== info.color
    ) {
      throw new Error(
        `Node ${label}: serviceInfo differs from another node of "${service}"`,
      );
    }
  }

  private checkRoot(schema: unknown, path: string): SchemaError[] {
    const errors = checkSchema(schema, path);
    if (errors.length === 0 && (schema as { type: string }).type !== 'object') {
      errors.push({ path, message: 'root schema must be of type object' });
    }
    return errors;
  }

  getAction(service: string, name: string): ActionNode | undefined {
    return this.nodes.get(keyOf('action', service, name)) as
      ActionNode | undefined;
  }

  getReaction(service: string, name: string): ReactionNode | undefined {
    return this.nodes.get(keyOf('reaction', service, name)) as
      ReactionNode | undefined;
  }

  /** Every node, in registration order. */
  list(): AreaNode[] {
    return [...this.nodes.values()];
  }

  /** Service ids that have at least one node, in registration order. */
  services(): string[] {
    return [...new Set(this.list().map((node) => node.service))];
  }

  /** Display info of a service, if one of its nodes declares it. */
  serviceInfo(service: string): ServiceInfo | undefined {
    return this.infos.get(service);
  }

  /**
   * Checks `params` against the node's parameter schema. `path` prefixes each
   * error so it points into the workflow (`then.0.params`).
   */
  validateParams(
    node: AreaNode,
    params: unknown,
    path = 'params',
  ): SchemaError[] {
    return validateValue(node.params, params, path);
  }
}
