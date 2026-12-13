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
import {
  RUN_STATUSES,
  type RunStatus,
  type Workflow,
} from '../../database/entities/index.js';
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

/** The latest run of a workflow, as stored in `runs`. */
export interface LastRun {
  status: RunStatus;
  startedAt: Date;
  finishedAt: Date | null;
  needsReconnect: string | null;
}

export class LastRunDto {
  @ApiProperty({ enum: RUN_STATUSES, enumName: 'RunStatus' })
  status: RunStatus;

  @ApiProperty({ type: String, format: 'date-time' })
  startedAt: Date;

  @ApiProperty({
    type: String,
    format: 'date-time',
    nullable: true,
    description: 'Null while the run is still running.',
  })
  finishedAt: Date | null;

  @ApiProperty({
    type: String,
    nullable: true,
    example: 'github',
    description:
      'Service whose connection is missing or expired, when that is why the ' +
      'run failed: clients offer to reconnect it. Null otherwise.',
  })
  needsReconnect: string | null;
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

  @ApiProperty({
    type: LastRunDto,
    nullable: true,
    description: 'The latest run, by start time. Null if it never ran.',
  })
  lastRun: LastRunDto | null;

  static from(workflow: Workflow, lastRun: LastRun | null): WorkflowDto {
    return {
      id: workflow.id,
      name: workflow.name,
      enabled: workflow.enabled,
      definition: workflow.definition as unknown as WorkflowDefinitionDto,
      createdAt: workflow.createdAt,
      updatedAt: workflow.updatedAt,
      lastRun: lastRun && {
        status: lastRun.status,
        startedAt: lastRun.startedAt,
        finishedAt: lastRun.finishedAt,
        needsReconnect: lastRun.needsReconnect,
      },
    };
  }
}
