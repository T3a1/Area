import { Injectable } from '@nestjs/common';
import { NodeRegistry } from '../nodes/node-registry.service.js';
import type { About, AboutServiceEntry } from './about.types.js';

/**
 * Builds `about.json` from the node registry only: there is no second
 * catalogue, so a node added to `nodes.list.ts` appears here unchanged.
 */
@Injectable()
export class AboutService {
  constructor(private readonly registry: NodeRegistry) {}

  build(host: string, now: Date = new Date()): About {
    const services = new Map<string, AboutServiceEntry>();
    for (const name of this.registry.services()) {
      services.set(name, { name, actions: [], reactions: [] });
    }
    for (const node of this.registry.list()) {
      const entry = { name: node.name, description: node.description };
      const service = services.get(node.service)!;
      (node.kind === 'action' ? service.actions : service.reactions).push(
        entry,
      );
    }
    return {
      client: { host },
      server: {
        current_time: Math.floor(now.getTime() / 1000),
        services: [...services.values()],
      },
    };
  }
}
