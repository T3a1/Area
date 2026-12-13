import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

/**
 * `GET /about.json`, in the format required by the subject. Fields are only
 * added to it (`display_name`, `icon_url`, `color`), never renamed.
 */

export class AboutNodeDto {
  @ApiProperty({ description: 'Action or REAction id', example: 'new_issue' })
  name: string;

  @ApiProperty({ description: 'Human name', example: 'New issue' })
  display_name: string;

  @ApiProperty({ example: 'A new issue is opened in a repository.' })
  description: string;
}

export class AboutServiceDto {
  @ApiProperty({ description: 'Service id', example: 'github' })
  name: string;

  @ApiProperty({ description: 'Human name', example: 'GitHub' })
  display_name: string;

  @ApiProperty({
    description: 'Path of the 128×128 PNG logo, on this server',
    example: '/static/services/github.png',
  })
  icon_url: string;

  @ApiPropertyOptional({
    description: 'Brand color, `#rrggbb`',
    example: '#181717',
    pattern: '^#[0-9a-fA-F]{6}$',
  })
  color?: string;

  @ApiProperty({ type: [AboutNodeDto] })
  actions: AboutNodeDto[];

  @ApiProperty({ type: [AboutNodeDto] })
  reactions: AboutNodeDto[];
}

export class AboutClientDto {
  @ApiProperty({
    description: 'IP address of the client that made the request',
    example: '10.0.0.1',
  })
  host: string;
}

export class AboutServerDto {
  @ApiProperty({
    description: 'Server time, in seconds since the Unix epoch',
    example: 1796810400,
  })
  current_time: number;

  @ApiProperty({ type: [AboutServiceDto] })
  services: AboutServiceDto[];
}

export class AboutDto {
  @ApiProperty({ type: AboutClientDto })
  client: AboutClientDto;

  @ApiProperty({ type: AboutServerDto })
  server: AboutServerDto;
}
