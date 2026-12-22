import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsUUID, Max, Min } from 'class-validator';

export const DEAD_LETTERS_PAGE_DEFAULT = 20;
export const DEAD_LETTERS_PAGE_MAX = 100;

export class ListDeadLettersQueryDto {
  @ApiPropertyOptional({
    format: 'uuid',
    description: 'Only the dead letters of this workflow.',
  })
  @IsOptional()
  @IsUUID()
  workflowId?: string;

  @ApiPropertyOptional({
    minimum: 1,
    maximum: DEAD_LETTERS_PAGE_MAX,
    default: DEAD_LETTERS_PAGE_DEFAULT,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(DEAD_LETTERS_PAGE_MAX)
  limit?: number;

  @ApiPropertyOptional({
    format: 'uuid',
    description:
      'Returns the dead letters older than this one: pass `nextBefore` of the previous page.',
  })
  @IsOptional()
  @IsUUID()
  before?: string;
}

/**
 * A trigger event the engine gave up on (ADR-0007): an `events` row in
 * status `failed`. Its payload is not exposed.
 */
export class DeadLetterDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Id of the trigger event; pass it to replay.',
  })
  id: string;

  @ApiProperty({ format: 'uuid' })
  workflowId: string;

  @ApiProperty()
  workflowName: string;

  @ApiProperty({ description: 'Service of the trigger, e.g. `github`.' })
  service: string;

  @ApiProperty({ description: 'Action of the trigger, e.g. `new_issue`.' })
  action: string;

  @ApiProperty({
    type: String,
    format: 'uuid',
    nullable: true,
    description:
      'The failed run of this event, in `GET /workflows/{id}/runs`; null if the engine failed before creating one.',
  })
  runId: string | null;

  @ApiProperty({ minimum: 1, description: 'Attempts made before giving up.' })
  attempts: number;

  @ApiProperty({
    type: String,
    nullable: true,
    description: 'Error of the last attempt.',
  })
  lastError: string | null;

  @ApiProperty({
    type: String,
    format: 'date-time',
    description: 'When the hook saw the event.',
  })
  receivedAt: string;

  @ApiProperty({
    type: String,
    format: 'date-time',
    description: 'When the last attempt failed.',
  })
  failedAt: string;
}

export class DeadLetterPageDto {
  @ApiProperty({ type: [DeadLetterDto], description: 'Newest first.' })
  deadLetters: DeadLetterDto[];

  @ApiProperty({
    type: String,
    format: 'uuid',
    nullable: true,
    description:
      'Pass it as `before` to load the next page; null when there is none.',
  })
  nextBefore: string | null;
}
