import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { AccountStore } from './account-store.js';
import { AuthController } from './auth.controller.js';
import { AuthGuard } from './auth.guard.js';
import { AuthService } from './auth.service.js';
import { GoogleConfig } from './google/google-config.js';
import { GoogleController } from './google/google.controller.js';
import { GoogleService } from './google/google.service.js';
import { MailConfig } from './mail-config.js';
import { Mailer } from './mailer.js';
import { MeController } from './me.controller.js';
import { MicrosoftController } from './microsoft/microsoft.controller.js';
import { SmtpMailer } from './smtp-mailer.js';
import { TypeormAccountStore } from './typeorm-account-store.js';

@Module({
  controllers: [
    AuthController,
    MeController,
    GoogleController,
    MicrosoftController,
  ],
  providers: [
    AuthService,
    MailConfig,
    GoogleConfig,
    GoogleService,
    { provide: APP_GUARD, useClass: AuthGuard },
    { provide: AccountStore, useClass: TypeormAccountStore },
    { provide: Mailer, useClass: SmtpMailer },
  ],
  exports: [AuthService],
})
export class AuthModule {}
