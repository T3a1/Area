import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsUUID, Max, Min } from 'class-validator';
import {
  RUN_BRANCHES,
  RUN_STATUSES,
  type RunBranch,
  type RunStatus,
} from '../../database/entities/index.js';
import {
  STEP_STATUSES,
  type StepRecord,
  type StepStatus,
} from '../../engine/run-step.js';

export const RUNS_PAGE_DEFAULT = 20;
export const RUNS_PAGE_MAX = 100;

export class ListRunsQueryDto {
  @ApiPropertyOptional({
    minimum: 1,
    maximum: RUNS_PAGE_MAX,
    default: RUNS_PAGE_DEFAULT,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(RUNS_PAGE_MAX)
  limit?: number;

  @ApiPropertyOptional({
    format: 'uuid',
    description:
      'Returns the runs older than this one: pass `nextBefore` of the previous page.',
  })
  @IsOptional()
  @IsUUID()
  before?: string;
}

/** One reaction step of a run. Step outputs are not exposed. */
export class RunStepDto {
  @ApiProperty({ description: 'Step id from the workflow definition.' })
  id: string;

  @ApiProperty()
  service: string;

  @ApiProperty()
  reaction: string;

  @ApiProperty({ enum: STEP_STATUSES, enumName: 'StepStatus' })
  status: StepStatus;

  @ApiProperty({
    type: String,
    format: 'date-time',
    nullable: true,
    description: 'Null for a skipped step.',
  })
  startedAt: string | null;

  @ApiProperty({
    type: String,
    format: 'date-time',
    nullable: true,
    description: 'Null for a skipped step.',
  })
  finishedAt: string | null;

  @ApiProperty({
    type: String,
    nullable: true,
    description: 'Why the step failed; null unless it failed.',
  })
  error: string | null;

  static from(step: StepRecord): RunStepDto {
    return {
      id: step.id,
      service: step.service,
      reaction: step.reaction,
      status: step.status,
      startedAt: step.startedAt,
      finishedAt: step.finishedAt,
      error: step.error ?? null,
    };
  }
}

export class RunDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({ enum: RUN_STATUSES, enumName: 'RunStatus' })
  status: RunStatus;

  @ApiProperty({
    enum: RUN_BRANCHES,
    enumName: 'RunBranch',
    nullable: true,
    description: 'Branch taken after the condition; null until evaluated.',
  })
  branch: RunBranch | null;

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
    description: 'Why the run failed, if it failed before or outside a step.',
  })
  error: string | null;

  @ApiProperty({
    type: [RunStepDto],
    description: 'Steps of the branch taken, in execution order.',
  })
  steps: RunStepDto[];
}

export class RunPageDto {
  @ApiProperty({ type: [RunDto], description: 'Newest first.' })
  runs: RunDto[];

  @ApiProperty({
    type: String,
    format: 'uuid',
    nullable: true,
    description:
      'Pass it as `before` to load the next page; null when there is none.',
  })
  nextBefore: string | null;
}
