import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { AccountStore } from './account-store.js';
import { AuthController } from './auth.controller.js';
import { AuthGuard } from './auth.guard.js';
import { AuthService } from './auth.service.js';
import { MailConfig } from './mail-config.js';
import { Mailer } from './mailer.js';
import { SmtpMailer } from './smtp-mailer.js';
import { TypeormAccountStore } from './typeorm-account-store.js';

@Module({
  controllers: [AuthController],
  providers: [
    AuthService,
    MailConfig,
    { provide: APP_GUARD, useClass: AuthGuard },
    { provide: AccountStore, useClass: TypeormAccountStore },
    { provide: Mailer, useClass: SmtpMailer },
  ],
  exports: [AuthService],
})
export class AuthModule {}
