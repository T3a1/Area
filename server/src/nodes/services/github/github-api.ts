import { Injectable } from '@nestjs/common';
import {
  NotSubscribedError,
  SubscriptionsService,
} from '../../../oauth/subscriptions.service.js';
import { ReconnectRequiredError } from '../../node.types.js';

const API_URL = 'https://api.github.com';
const REPO = /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/;

export class GithubApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = 'GithubApiError';
  }
}

export function assertRepo(repo: unknown): string {
  if (
    typeof repo !== 'string' ||
    !REPO.test(repo) ||
    repo.split('/').some((part) => part === '.' || part === '..')
  ) {
    throw new GithubApiError(400, 'repo must look like "owner/name"');
  }
  return repo;
}

@Injectable()
export class GithubApi {
  constructor(private readonly subscriptions: SubscriptionsService) {}

  async get<T>(
    userId: string,
    path: string,
    query: Record<string, string> = {},
  ): Promise<T> {
    const url = new URL(`${API_URL}${path}`);
    for (const [key, value] of Object.entries(query)) {
      url.searchParams.set(key, value);
    }
    return this.send<T>(userId, url, { method: 'GET' });
  }

  async post<T>(userId: string, path: string, body: unknown): Promise<T> {
    return this.send<T>(userId, new URL(`${API_URL}${path}`), {
      method: 'POST',
      body: JSON.stringify(body),
    });
  }

  private async send<T>(
    userId: string,
    url: URL,
    init: { method: string; body?: string },
  ): Promise<T> {
    const token = await this.token(userId);
    let response: Response;
    try {
      response = await fetch(url, {
        ...init,
        headers: {
          Accept: 'application/vnd.github+json',
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
          'User-Agent': 'area-server',
          'X-GitHub-Api-Version': '2022-11-28',
        },
        signal: AbortSignal.timeout(10_000),
      });
    } catch {
      throw new GithubApiError(502, 'GitHub did not answer');
    }
    if (!response.ok) {
      // An expired or revoked token: only reconnecting can fix it.
      if (response.status === 401) {
        throw new ReconnectRequiredError(
          'github',
          `GitHub refused the token of the user (401)`,
        );
      }
      throw new GithubApiError(
        response.status,
        `GitHub answered ${response.status} on ${init.method} ${url.pathname}`,
      );
    }
    return (await response.json()) as T;
  }

  private async token(userId: string): Promise<string> {
    try {
      return await this.subscriptions.accessToken(userId, 'github');
    } catch (error) {
      if (error instanceof NotSubscribedError) {
        throw new ReconnectRequiredError('github');
      }
      throw error;
    }
  }
}
