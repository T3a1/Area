import {
  Module,
  type DynamicModule,
  type ModuleMetadata,
  type Provider,
  type Type,
} from '@nestjs/common';
import { NODES, NodeRegistry } from './node-registry.service.js';
import { NODE_CLASSES } from './nodes.list.js';
import type { AreaNode } from './node.types.js';

export interface NodesModuleOptions {
  /** Modules whose providers the nodes inject (e.g. `OauthModule`). */
  imports?: ModuleMetadata['imports'];
  /** Helpers shared by the nodes of a service (e.g. an API client). */
  providers?: Provider[];
}

/**
 * Builds every node of `nodes.list.ts` as a Nest provider (so a node can
 * inject services, e.g. OAuth tokens) and fills the `NodeRegistry` with them.
 */
@Module({})
export class NodesModule {
  static forRoot(
    classes: Type<AreaNode>[] = NODE_CLASSES,
    { imports = [], providers = [] }: NodesModuleOptions = {},
  ): DynamicModule {
    return {
      module: NodesModule,
      global: true,
      imports,
      providers: [
        ...providers,
        ...classes,
        {
          provide: NODES,
          useFactory: (...nodes: AreaNode[]) => nodes,
          inject: classes,
        },
        NodeRegistry,
      ],
      exports: [NodeRegistry],
    };
  }
}
