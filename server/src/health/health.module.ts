import { Module } from '@nestjs/common';
import { HealthController } from './health.controller.js';
import { OidcProviders } from './oidc-providers.js';

@Module({
  controllers: [HealthController],
  providers: [OidcProviders],
})
export class HealthModule {}
