import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsDefined,
  IsOptional,
  IsString,
  Length,
  ValidateNested,
} from 'class-validator';
import type { Workflow } from '../../database/entities/index.js';
import { WorkflowDefinitionDto } from './workflow-definition.dto.js';

const NAME_MAX = 100;

export class CreateWorkflowDto {
  @ApiProperty({ minLength: 1, maxLength: NAME_MAX, example: 'Bug triage' })
  @IsString()
  @Length(1, NAME_MAX)
  name: string;

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean()
  enabled?: boolean;

  @ApiProperty({ type: WorkflowDefinitionDto })
  @IsDefined()
  @ValidateNested()
  @Type(() => WorkflowDefinitionDto)
  definition: WorkflowDefinitionDto;
}

/** Partial update. `enabled` changes through the enable/disable endpoints. */
export class UpdateWorkflowDto {
  @ApiPropertyOptional({ minLength: 1, maxLength: NAME_MAX })
  @IsOptional()
  @IsString()
  @Length(1, NAME_MAX)
  name?: string;

  @ApiPropertyOptional({ type: WorkflowDefinitionDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => WorkflowDefinitionDto)
  definition?: WorkflowDefinitionDto;
}

export class WorkflowDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty()
  name: string;

  @ApiProperty()
  enabled: boolean;

  @ApiProperty({ type: WorkflowDefinitionDto })
  definition: WorkflowDefinitionDto;

  @ApiProperty({ type: String, format: 'date-time' })
  createdAt: Date;

  @ApiProperty({ type: String, format: 'date-time' })
  updatedAt: Date;

  static from(workflow: Workflow): WorkflowDto {
    return {
      id: workflow.id,
      name: workflow.name,
      enabled: workflow.enabled,
      definition: workflow.definition as unknown as WorkflowDefinitionDto,
      createdAt: workflow.createdAt,
      updatedAt: workflow.updatedAt,
    };
  }
}
