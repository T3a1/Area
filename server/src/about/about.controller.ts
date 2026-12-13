import {
  Controller,
  Get,
  NotFoundException,
  Param,
  Req,
  Res,
} from '@nestjs/common';
import {
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiProduces,
  ApiTags,
} from '@nestjs/swagger';
import type { Request, Response } from 'express';
import { AboutService } from './about.service.js';
import { AboutDto } from './about.types.js';
import { ICONS_DIR } from './service-icons.js';

/** Strips the IPv6 prefix Node adds to IPv4 addresses (`::ffff:1.2.3.4`). */
export function clientHost(ip: string | undefined): string {
  if (!ip) return '';
  return ip.startsWith('::ffff:') ? ip.slice('::ffff:'.length) : ip;
}

const ICON_MAX_AGE_MS = 24 * 60 * 60 * 1000;

@ApiTags('About')
@Controller()
export class AboutController {
  constructor(private readonly about: AboutService) {}

  @Get('about.json')
  @ApiOkResponse({ type: AboutDto })
  get(@Req() request: Request): AboutDto {
    return this.about.build(clientHost(request.ip));
  }

  /**
   * Serves a service logo named in `about.json`. Only those files are served,
   * so a crafted name (`../x`) is a 404, never a read outside the folder.
   */
  @Get('static/services/:file')
  @ApiProduces('image/png')
  @ApiOkResponse({
    description: 'PNG logo, 128×128',
    schema: { type: 'string', format: 'binary' },
  })
  @ApiNotFoundResponse({ description: 'No service has this logo' })
  icon(@Param('file') file: string, @Res() response: Response): void {
    if (!this.about.icons().includes(file)) {
      throw new NotFoundException();
    }
    response.sendFile(file, { root: ICONS_DIR, maxAge: ICON_MAX_AGE_MS });
  }
}
