/** Sends the mails of the auth module. The SMTP implementation follows ADR-0016. */
export abstract class Mailer {
  abstract sendConfirmation(to: string, token: string): Promise<void>;
}
