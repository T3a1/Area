import { ApiProperty } from '@nestjs/swagger';

export type CheckStatus = 'up' | 'down';

export class HealthChecksDto {
  @ApiProperty({
    enum: ['up', 'down'],
    description: '`down` when PostgreSQL does not answer `SELECT 1` in time.',
  })
  database: CheckStatus;

  @ApiProperty({
    enum: ['up', 'down'],
    description: '`down` when the hook scheduler loop is not running.',
  })
  hookScheduler: CheckStatus;
}

export class HealthDto {
  @ApiProperty({
    enum: ['ok', 'error'],
    description: '`error` as soon as one check is `down`.',
  })
  status: 'ok' | 'error';

  @ApiProperty({ type: HealthChecksDto })
  checks: HealthChecksDto;
}
