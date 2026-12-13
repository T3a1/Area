import {
  ApiProperty,
  ApiPropertyOptional,
  getSchemaPath,
} from '@nestjs/swagger';
import type { SchemaType } from '../nodes/node-schema.js';

/**
 * `GET /about.json`, in the format required by the subject. Fields are only
 * added to it (`display_name`, `icon_url`, `color`), never renamed.
 */

/**
 * A node's parameter or output schema (ADR-0011): a small subset of JSON
 * Schema, published unchanged from the node registry.
 */
export class NodeSchemaDto {
  @ApiProperty({
    enum: ['string', 'number', 'integer', 'boolean', 'array', 'object'],
  })
  type: SchemaType;

  @ApiPropertyOptional({ description: 'Text shown in the builder' })
  description?: string;

  @ApiPropertyOptional({
    description: '`object` only: its fields',
    type: 'object',
    additionalProperties: { $ref: getSchemaPath('NodeSchemaDto') },
  })
  properties?: Record<string, NodeSchemaDto>;

  @ApiPropertyOptional({
    description: '`object` only: names of the mandatory fields',
    type: [String],
  })
  required?: string[];

  @ApiPropertyOptional({
    description: '`array` only: the schema of every element',
    type: () => NodeSchemaDto,
  })
  items?: NodeSchemaDto;

  @ApiPropertyOptional({
    description: '`string`, `number`, `integer` only: allowed values',
    type: 'array',
    items: { oneOf: [{ type: 'string' }, { type: 'number' }] },
  })
  enum?: (string | number)[];

  @ApiPropertyOptional({
    description:
      '`string` only, informative (`uri`, `date-time`, `email`): not checked',
    example: 'uri',
  })
  format?: string;
}

export class AboutNodeDto {
  @ApiProperty({ description: 'Action or REAction id', example: 'new_issue' })
  name: string;

  @ApiProperty({ description: 'Human name', example: 'New issue' })
  display_name: string;

  @ApiProperty({ example: 'A new issue is opened in a repository.' })
  description: string;

  @ApiProperty({
    description:
      'Schema of the step `params`; `{ "type": "object", "properties": {} }` when there are none',
    type: () => NodeSchemaDto,
  })
  params: NodeSchemaDto;

  @ApiProperty({
    description:
      'Schema of what the node produces: the fields a key path such as `{{ trigger.title }}` may read',
    type: () => NodeSchemaDto,
  })
  output: NodeSchemaDto;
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

  @ApiProperty({
    description:
      'The user must connect an account (OAuth2 subscription, `POST /subscriptions/{service}`) before using it',
    example: true,
  })
  needs_subscription: boolean;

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
