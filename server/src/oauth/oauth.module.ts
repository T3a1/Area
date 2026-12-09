import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Subscription, Token } from '../database/entities/index.js';
import { OauthCallbackController } from './oauth-callback.controller.js';
import { OauthConfig } from './oauth-config.js';
import { SubscriptionsController } from './subscriptions.controller.js';
import { SubscriptionsService } from './subscriptions.service.js';
import { TokenCipher, UnavailableTokenCipher } from './token-cipher.js';

/** OAuth2 subscriptions to third-party services (M07a). Needs `DatabaseModule`. */
@Module({
  imports: [TypeOrmModule.forFeature([Subscription, Token])],
  controllers: [SubscriptionsController, OauthCallbackController],
  providers: [
    OauthConfig,
    SubscriptionsService,
    { provide: TokenCipher, useClass: UnavailableTokenCipher },
  ],
  exports: [SubscriptionsService, TokenCipher],
})
export class OauthModule {}
