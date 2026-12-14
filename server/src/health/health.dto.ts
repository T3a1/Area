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

  @ApiProperty({
    enum: ['up', 'down'],
    description:
      '`down` when a configured OIDC provider does not serve its discovery document in time. ' +
      '`up` when none is configured. Never makes the answer `503`.',
  })
  oidc: CheckStatus;
}

export class HealthDto {
  @ApiProperty({
    enum: ['ok', 'error'],
    description: '`error` as soon as `database` or `hookScheduler` is `down`.',
  })
  status: 'ok' | 'error';

  @ApiProperty({ type: HealthChecksDto })
  checks: HealthChecksDto;
}
