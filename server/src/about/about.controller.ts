import { Controller, Get, Req } from '@nestjs/common';
import type { Request } from 'express';
import { AboutService } from './about.service.js';
import type { About } from './about.types.js';

/** Strips the IPv6 prefix Node adds to IPv4 addresses (`::ffff:1.2.3.4`). */
export function clientHost(ip: string | undefined): string {
  if (!ip) return '';
  return ip.startsWith('::ffff:') ? ip.slice('::ffff:'.length) : ip;
}

@Controller()
export class AboutController {
  constructor(private readonly about: AboutService) {}

  @Get('about.json')
  get(@Req() request: Request): About {
    return this.about.build(clientHost(request.ip));
  }
}
