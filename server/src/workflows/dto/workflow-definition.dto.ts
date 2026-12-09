import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  Equals,
  IsArray,
  IsDefined,
  IsObject,
  IsOptional,
  IsString,
  Matches,
  ValidateNested,
} from 'class-validator';

/**
 * Workflow definition, format version 1 (ADR-0008). These classes check the
 * outline of the document; the full save-time validation (registry, params,
 * condition, key paths) is M10b (#68).
 */

const ID_PATTERN = /^[a-z][a-z0-9_]*$/;

export class TriggerDto {
  @ApiProperty({ enum: ['trigger'], example: 'trigger' })
  @Equals('trigger')
  id: 'trigger';

  @ApiProperty({ example: 'github' })
  @IsString()
  service: string;

  @ApiProperty({ example: 'issue_opened' })
  @IsString()
  action: string;

  @ApiProperty({
    type: 'object',
    additionalProperties: true,
    example: { repository: 'team/area' },
  })
  @IsObject()
  params: Record<string, unknown>;
}

export class ReactionStepDto {
  @ApiProperty({ pattern: ID_PATTERN.source, example: 'alert' })
  @Matches(ID_PATTERN)
  id: string;

  @ApiProperty({ example: 'discord' })
  @IsString()
  service: string;

  @ApiProperty({ example: 'post_message' })
  @IsString()
  reaction: string;

  @ApiProperty({
    type: 'object',
    additionalProperties: true,
    example: { channel: 'alerts', content: 'Bug: {{ trigger.title }}' },
  })
  @IsObject()
  params: Record<string, unknown>;
}

export class WorkflowDefinitionDto {
  @ApiProperty({ enum: [1], example: 1 })
  @Equals(1)
  version: 1;

  @ApiProperty({ type: TriggerDto })
  @IsDefined()
  @ValidateNested()
  @Type(() => TriggerDto)
  trigger: TriggerDto;

  @ApiPropertyOptional({
    type: 'object',
    additionalProperties: true,
    nullable: true,
    description:
      'Null, one comparison `{ left, operator, right }`, or one group `{ all: [...] }` / `{ any: [...] }` (ADR-0008).',
  })
  @IsOptional()
  @IsObject()
  condition?: Record<string, unknown> | null;

  @ApiProperty({ type: [ReactionStepDto], minItems: 1 })
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => ReactionStepDto)
  // oxlint-disable-next-line unicorn/no-thenable -- ADR-0008 field name, an array
  then: ReactionStepDto[];

  @ApiPropertyOptional({ type: [ReactionStepDto], default: [] })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ReactionStepDto)
  else?: ReactionStepDto[];
}
