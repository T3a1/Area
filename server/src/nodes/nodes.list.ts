import type { Type } from '@nestjs/common';
import type { AreaNode } from './node.types.js';

/**
 * Every Action and REAction of the server. This is the only place a node is
 * registered: add the class here (see README.md). No code is loaded at runtime.
 */
export const NODE_CLASSES: Type<AreaNode>[] = [];
