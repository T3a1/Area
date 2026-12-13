import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { Injectable, type OnModuleInit } from '@nestjs/common';
import { NodeRegistry } from '../nodes/node-registry.service.js';
import { findOauthProvider } from '../oauth/oauth-providers.js';
import type { AboutDto, AboutServiceDto } from './about.types.js';
import { DEFAULT_ICON, ICONS_DIR, iconUrl } from './service-icons.js';

/**
 * Builds `about.json` from the node registry only: there is no second
 * catalogue, so a node added to `nodes.list.ts` appears here unchanged, with
 * the display name, logo and color its service declares, and its parameter
 * and output schemas as the save-time validator reads them (ADR-0011).
 */
@Injectable()
export class AboutService implements OnModuleInit {
  constructor(private readonly registry: NodeRegistry) {}

  /** Stops the server if a declared logo is missing from `static/services/`. */
  onModuleInit(): void {
    const missing = this.icons().filter(
      (icon) => !existsSync(join(ICONS_DIR, icon)),
    );
    if (missing.length > 0) {
      throw new Error(
        `Service icons missing from ${ICONS_DIR}: ${missing.join(', ')}`,
      );
    }
  }

  /** File names of every logo `about.json` can point to. */
  icons(): string[] {
    const icons = this.registry
      .services()
      .map((name) => this.registry.serviceInfo(name)?.icon ?? DEFAULT_ICON);
    return [...new Set([...icons, DEFAULT_ICON])];
  }

  build(host: string, now: Date = new Date()): AboutDto {
    const services = new Map<string, AboutServiceDto>();
    for (const name of this.registry.services()) {
      const info = this.registry.serviceInfo(name);
      services.set(name, {
        name,
        display_name: info?.displayName ?? name,
        icon_url: iconUrl(info?.icon ?? DEFAULT_ICON),
        ...(info?.color !== undefined && { color: info.color }),
        // True as soon as the service has an OAuth provider, even when this
        // server has no client ID for it (`POST /subscriptions` says 503).
        needs_subscription: findOauthProvider(name) !== undefined,
        actions: [],
        reactions: [],
      });
    }
    for (const node of this.registry.list()) {
      const entry = {
        name: node.name,
        display_name: node.displayName ?? node.name,
        description: node.description,
        params: node.params,
        output: node.output,
      };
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
