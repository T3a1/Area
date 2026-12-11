import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Subscription, Token } from '../database/entities/index.js';
import { OauthCallbackController } from './oauth-callback.controller.js';
import { OauthConfig } from './oauth-config.js';
import { SubscriptionsController } from './subscriptions.controller.js';
import { SubscriptionsService } from './subscriptions.service.js';
import { AesGcmTokenCipher } from './aes-gcm-token-cipher.js';
import { TokenCipher } from './token-cipher.js';

@Module({
  imports: [TypeOrmModule.forFeature([Subscription, Token])],
  controllers: [SubscriptionsController, OauthCallbackController],
  providers: [
    OauthConfig,
    SubscriptionsService,
    { provide: TokenCipher, useClass: AesGcmTokenCipher },
  ],
  exports: [SubscriptionsService, TokenCipher],
})
export class OauthModule {}
