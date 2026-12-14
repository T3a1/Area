import {
  BadRequestException,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Subscription, Token } from '../database/entities/index.js';
import { OauthConfig } from './oauth-config.js';
import { findOauthProvider, type OauthProvider } from './oauth-providers.js';
import { createState, verifyState } from './oauth-state.js';
import { TokenCipher } from './token-cipher.js';

/** An access token this close to its end is renewed before use. */
const EXPIRY_MARGIN_MS = 60_000;

export interface CallbackQuery {
  code?: string;
  state?: string;
  error?: string;
}

export interface CallbackResult {
  service: string;
  status: 'connected' | 'error';
  returnTo: string | null;
}

interface TokenResponse {
  access_token?: unknown;
  refresh_token?: unknown;
  expires_in?: unknown;
  scope?: unknown;
  error?: unknown;
}

interface ProviderTokens {
  accessToken: string;
  refreshToken: string | null;
  expiresAt: Date | null;
  scopes: string[];
}

export class NotSubscribedError extends Error {
  constructor(service: string) {
    super(`The user is not subscribed to ${service}.`);
    this.name = 'NotSubscribedError';
  }
}

@Injectable()
export class SubscriptionsService {
  constructor(
    @InjectRepository(Subscription)
    private readonly subscriptions: Repository<Subscription>,
    @InjectRepository(Token)
    private readonly tokens: Repository<Token>,
    private readonly config: OauthConfig,
    private readonly cipher: TokenCipher,
  ) {}

  list(userId: string): Promise<Subscription[]> {
    return this.subscriptions.find({
      where: { userId },
      order: { service: 'ASC' },
    });
  }

  authorizeUrl(userId: string, service: string, returnTo?: string): string {
    const provider = this.provider(service);
    const client = this.client(provider);
    const state = createState(
      { userId, service, returnTo: this.allowedReturnTo(returnTo) },
      this.config.stateSecret(),
    );

    const url = new URL(provider.authorizeUrl);
    url.searchParams.set('response_type', 'code');
    url.searchParams.set('client_id', client.clientId);
    url.searchParams.set('redirect_uri', this.config.redirectUri(service));
    url.searchParams.set('scope', provider.scopes.join(' '));
    url.searchParams.set('state', state);
    for (const [name, value] of Object.entries(
      provider.authorizeParams ?? {},
    )) {
      url.searchParams.set(name, value);
    }
    return url.toString();
  }

  async complete(
    service: string,
    query: CallbackQuery,
  ): Promise<CallbackResult> {
    const state = verifyState(query.state ?? '', this.config.stateSecret());
    if (!state || state.service !== service) {
      throw new BadRequestException('Invalid or expired state.');
    }
    const provider = this.provider(service);
    const failed: CallbackResult = {
      service,
      status: 'error',
      returnTo: state.returnTo,
    };
    if (query.error || !query.code) return failed;

    const tokens = await this.exchange(provider, query.code);
    if (!tokens) return failed;

    await this.store(state.userId, service, tokens);
    return { service, status: 'connected', returnTo: state.returnTo };
  }

  async unsubscribe(userId: string, service: string): Promise<void> {
    const subscription = await this.subscriptions.findOneBy({
      userId,
      service,
    });
    if (!subscription) {
      throw new NotFoundException(`No subscription to ${service}.`);
    }
    await this.tokens.delete({ subscriptionId: subscription.id });
    await this.subscriptions.delete({ id: subscription.id });
  }

  async accessToken(userId: string, service: string): Promise<string> {
    const subscription = await this.subscriptions.findOneBy({
      userId,
      service,
    });
    const token =
      subscription &&
      (await this.tokens.findOneBy({ subscriptionId: subscription.id }));
    if (!token) {
      throw new NotSubscribedError(service);
    }
    if (
      token.expiresAt &&
      token.expiresAt.getTime() <= Date.now() + EXPIRY_MARGIN_MS
    ) {
      return this.refresh(userId, service, token);
    }
    return this.cipher.decrypt(token.accessTokenCiphertext, {
      service,
      userId,
      kind: 'access',
    });
  }

  /**
   * Gets a new access token with the refresh token. `NotSubscribedError` means
   * only reconnecting can help; any other failure may work on a later try.
   */
  private async refresh(
    userId: string,
    service: string,
    token: Token,
  ): Promise<string> {
    if (!token.refreshTokenCiphertext) throw new NotSubscribedError(service);
    const provider = this.provider(service);
    const client = this.client(provider);
    const response = await this.requestToken(provider, {
      grant_type: 'refresh_token',
      client_id: client.clientId,
      client_secret: client.clientSecret,
      refresh_token: this.cipher.decrypt(token.refreshTokenCiphertext, {
        service,
        userId,
        kind: 'refresh',
      }),
    });
    const body = (await response.json().catch(() => ({}))) as TokenResponse;
    // Revoked or expired refresh token (RFC 6749, section 5.2).
    if (body.error === 'invalid_grant') throw new NotSubscribedError(service);
    const tokens = response.ok ? this.readTokens(body) : null;
    if (!tokens) {
      throw new Error(`Could not refresh the ${service} token.`);
    }

    token.accessTokenCiphertext = this.cipher.encrypt(tokens.accessToken, {
      service,
      userId,
      kind: 'access',
    });
    // Providers that do not rotate the refresh token send none back.
    if (tokens.refreshToken !== null) {
      token.refreshTokenCiphertext = this.cipher.encrypt(tokens.refreshToken, {
        service,
        userId,
        kind: 'refresh',
      });
    }
    token.expiresAt = tokens.expiresAt;
    await this.tokens.save(token);
    return tokens.accessToken;
  }

  private requestToken(
    provider: OauthProvider,
    params: Record<string, string>,
  ): Promise<Response> {
    return fetch(provider.tokenUrl, {
      method: 'POST',
      headers: { Accept: 'application/json' },
      body: new URLSearchParams(params),
      signal: AbortSignal.timeout(10_000),
    });
  }

  private provider(service: string): OauthProvider {
    const provider = findOauthProvider(service);
    if (!provider) throw new NotFoundException(`Unknown service ${service}.`);
    return provider;
  }

  private client(provider: OauthProvider) {
    const client = this.config.client(provider);
    if (!client) {
      throw new ServiceUnavailableException(
        `${provider.service} is not configured on this server.`,
      );
    }
    return client;
  }

  private allowedReturnTo(requested?: string): string | null {
    const allowed = this.config.returnUrls();
    if (requested === undefined) return allowed[0] ?? null;
    if (!allowed.includes(requested)) {
      throw new BadRequestException('returnTo is not an allowed address.');
    }
    return requested;
  }

  private async exchange(
    provider: OauthProvider,
    code: string,
  ): Promise<ProviderTokens | null> {
    const client = this.client(provider);
    const response = await this.requestToken(provider, {
      grant_type: 'authorization_code',
      client_id: client.clientId,
      client_secret: client.clientSecret,
      code,
      redirect_uri: this.config.redirectUri(provider.service),
    });
    if (!response.ok) return null;

    return this.readTokens((await response.json()) as TokenResponse);
  }

  private readTokens(body: TokenResponse): ProviderTokens | null {
    if (typeof body.access_token !== 'string' || !body.access_token) {
      return null;
    }
    return {
      accessToken: body.access_token,
      refreshToken:
        typeof body.refresh_token === 'string' ? body.refresh_token : null,
      expiresAt:
        typeof body.expires_in === 'number'
          ? new Date(Date.now() + body.expires_in * 1000)
          : null,

      scopes:
        typeof body.scope === 'string'
          ? body.scope.split(/[\s,]+/).filter(Boolean)
          : [],
    };
  }

  private async store(
    userId: string,
    service: string,
    tokens: ProviderTokens,
  ): Promise<void> {
    const accessTokenCiphertext = this.cipher.encrypt(tokens.accessToken, {
      service,
      userId,
      kind: 'access',
    });
    const refreshTokenCiphertext =
      tokens.refreshToken === null
        ? null
        : this.cipher.encrypt(tokens.refreshToken, {
            service,
            userId,
            kind: 'refresh',
          });

    const subscription =
      (await this.subscriptions.findOneBy({ userId, service })) ??
      (await this.subscriptions.save(
        this.subscriptions.create({ userId, service }),
      ));
    await this.tokens.delete({ subscriptionId: subscription.id });
    await this.tokens.save(
      this.tokens.create({
        subscriptionId: subscription.id,
        accessTokenCiphertext,
        refreshTokenCiphertext,
        expiresAt: tokens.expiresAt,
        scopes: tokens.scopes,
      }),
    );
  }
}
