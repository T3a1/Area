import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { createTransport, type Transporter } from 'nodemailer';
import { MailConfig } from './mail-config.js';
import { Mailer } from './mailer.js';

@Injectable()
export class SmtpMailer extends Mailer {
  private transporter: Transporter | null = null;

  constructor(private readonly config: MailConfig) {
    super();
  }

  async sendConfirmation(to: string, token: string): Promise<void> {
    const smtp = this.config.smtp();
    if (!smtp) {
      throw new ServiceUnavailableException('No mail server is configured.');
    }
    const link = this.config.confirmationUrl(token);
    this.transporter ??= createTransport({
      host: smtp.host,
      port: smtp.port,
      auth: smtp.user
        ? { user: smtp.user, pass: smtp.password ?? '' }
        : undefined,
    });
    await this.transporter.sendMail({
      from: smtp.from,
      to,
      subject: 'Confirm your AREA account',
      text: `Welcome to AREA.\n\nConfirm your address within 24 hours:\n${link}\n\nIf you did not create an account, ignore this mail.`,
    });
  }
}
