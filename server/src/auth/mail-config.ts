import { Injectable } from '@nestjs/common';

const DEFAULT_PORT = 587;
const DEFAULT_WEB_URL = 'http://localhost:8081';

export interface SmtpSettings {
  host: string;
  port: number;
  from: string;
  user: string | null;
  password: string | null;
}

/** Reads the `MAIL_*` variables (ADR-0016). Nothing here is ever logged. */
@Injectable()
export class MailConfig {
  /** Null when no mail server is configured: register then answers 503. */
  smtp(): SmtpSettings | null {
    const host = process.env.MAIL_HOST;
    if (!host) return null;
    return {
      host,
      port: Number(process.env.MAIL_PORT) || DEFAULT_PORT,
      from: process.env.MAIL_FROM || 'no-reply@area.local',
      user: process.env.MAIL_USER || null,
      password: process.env.MAIL_PASSWORD || null,
    };
  }

  /** The page of the web client that posts the token to `/auth/confirm`. */
  confirmationUrl(token: string): string {
    const base = (process.env.WEB_BASE_URL || DEFAULT_WEB_URL).replace(
      /\/+$/,
      '',
    );
    return `${base}/confirm-email?token=${encodeURIComponent(token)}`;
  }
}
