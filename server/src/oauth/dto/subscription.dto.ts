import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, MaxLength } from 'class-validator';
import type { Subscription } from '../../database/entities/index.js';

const URL_MAX = 2000;

export class SubscribeDto {
  @ApiPropertyOptional({
    description:
      'Client address to come back to after the provider. Must be one of the addresses the server allows; defaults to the first one.',
    example: 'http://localhost:8081/services',
    maxLength: URL_MAX,
  })
  @IsOptional()
  @IsString()
  @MaxLength(URL_MAX)
  returnTo?: string;
}

export class AuthorizationDto {
  @ApiProperty({
    description: 'Address to open in a browser to authorize the service.',
    example: 'https://github.com/login/oauth/authorize?client_id=...',
  })
  authorizeUrl: string;
}

export class SubscriptionDto {
  @ApiProperty({ example: 'github' })
  service: string;

  @ApiProperty({ format: 'date-time' })
  createdAt: string;

  static from(subscription: Subscription): SubscriptionDto {
    return {
      service: subscription.service,
      createdAt: subscription.createdAt.toISOString(),
    };
  }
}

export class CallbackResultDto {
  @ApiProperty({ example: 'github' })
  service: string;

  @ApiProperty({ enum: ['connected', 'error'] })
  status: 'connected' | 'error';
}
