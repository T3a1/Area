import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { Subscription, Token } from '../database/entities/index.js';
import { OauthCallbackController } from './oauth-callback.controller.js';
import { OauthConfig } from './oauth-config.js';
import { SubscriptionsController } from './subscriptions.controller.js';
import { SubscriptionsService } from './subscriptions.service.js';
import { AesGcmTokenCipher } from './aes-gcm-token-cipher.js';
import { TokenCipher } from './token-cipher.js';

describe('subscriptions in the OpenAPI description', () => {
  it('describes every endpoint and its bodies', async () => {
    const module = await Test.createTestingModule({
      controllers: [SubscriptionsController, OauthCallbackController],
      providers: [
        OauthConfig,
        SubscriptionsService,
        { provide: TokenCipher, useClass: AesGcmTokenCipher },
        { provide: getRepositoryToken(Subscription), useValue: {} },
        { provide: getRepositoryToken(Token), useValue: {} },
      ],
    }).compile();
    const app = module.createNestApplication();
    await app.init();

    const document = SwaggerModule.createDocument(
      app,
      new DocumentBuilder().build(),
    );
    await app.close();

    expect(Object.keys(document.paths).sort()).toEqual([
      '/oauth/callback/{service}',
      '/subscriptions',
      '/subscriptions/{service}',
    ]);
    expect(
      Object.keys(document.paths['/subscriptions/{service}']).sort(),
    ).toEqual(['delete', 'post']);
    expect(Object.keys(document.components?.schemas ?? {})).toEqual(
      expect.arrayContaining([
        'SubscribeDto',
        'AuthorizationDto',
        'SubscriptionDto',
        'CallbackResultDto',
      ]),
    );
  });
});
