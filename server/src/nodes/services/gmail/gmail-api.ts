import { Injectable } from '@nestjs/common';
import {
  NotSubscribedError,
  SubscriptionsService,
} from '../../../oauth/subscriptions.service.js';
import { ReconnectRequiredError } from '../../node.types.js';

const API_URL = 'https://gmail.googleapis.com/gmail/v1';

export class GmailApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = 'GmailApiError';
  }
}

@Injectable()
export class GmailApi {
  constructor(private readonly subscriptions: SubscriptionsService) {}

  async post<T>(userId: string, path: string, body: unknown): Promise<T> {
    const token = await this.token(userId);
    let response: Response;
    try {
      response = await fetch(`${API_URL}${path}`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
          'User-Agent': 'area-server',
        },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(10_000),
      });
    } catch {
      throw new GmailApiError(502, 'Gmail did not answer');
    }
    if (!response.ok) {
      // An expired or revoked token: only reconnecting can fix it.
      if (response.status === 401) {
        throw new ReconnectRequiredError(
          'gmail',
          `Gmail refused the token of the user (401)`,
        );
      }
      throw new GmailApiError(
        response.status,
        `Gmail answered ${response.status} on POST ${path}`,
      );
    }
    return (await response.json()) as T;
  }

  private async token(userId: string): Promise<string> {
    try {
      return await this.subscriptions.accessToken(userId, 'gmail');
    } catch (error) {
      if (error instanceof NotSubscribedError) {
        throw new ReconnectRequiredError('gmail');
      }
      throw error;
    }
  }
}
