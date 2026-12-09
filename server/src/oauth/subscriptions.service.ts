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

/** What the provider sent back to the callback. */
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

/** The fields of an OAuth2 token response this server uses. */
interface TokenResponse {
  access_token?: unknown;
  refresh_token?: unknown;
  expires_in?: unknown;
  scope?: unknown;
}

interface ProviderTokens {
  accessToken: string;
  refreshToken: string | null;
  expiresAt: Date | null;
  scopes: string[];
}

/** Connects and disconnects a user's third-party services through OAuth2 (M07a). */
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

  /** First half of the flow: the provider address the user must open. */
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
    return url.toString();
  }

  /**
   * Second half: the provider sent the user back. Checks the `state`,
   * exchanges the code for tokens and stores them encrypted.
   */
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

  /** Only addresses the server lists may receive the user after the callback. */
  private allowedReturnTo(requested?: string): string | null {
    const allowed = this.config.returnUrls();
    if (requested === undefined) return allowed[0] ?? null;
    if (!allowed.includes(requested)) {
      throw new BadRequestException('returnTo is not an allowed address.');
    }
    return requested;
  }

  /** Returns `null` when the provider refuses the code. */
  private async exchange(
    provider: OauthProvider,
    code: string,
  ): Promise<ProviderTokens | null> {
    const client = this.client(provider);
    const response = await fetch(provider.tokenUrl, {
      method: 'POST',
      headers: { Accept: 'application/json' },
      body: new URLSearchParams({
        grant_type: 'authorization_code',
        client_id: client.clientId,
        client_secret: client.clientSecret,
        code,
        redirect_uri: this.config.redirectUri(provider.service),
      }),
    });
    if (!response.ok) return null;

    const body = (await response.json()) as TokenResponse;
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
      // GitHub separates scopes with commas, the standard with spaces.
      scopes:
        typeof body.scope === 'string'
          ? body.scope.split(/[\s,]+/).filter(Boolean)
          : [],
    };
  }

  /** Encrypts first: if encryption fails, nothing is written. */
  private async store(
    userId: string,
    service: string,
    tokens: ProviderTokens,
  ): Promise<void> {
    const accessTokenCiphertext = this.cipher.encrypt(tokens.accessToken);
    const refreshTokenCiphertext =
      tokens.refreshToken === null
        ? null
        : this.cipher.encrypt(tokens.refreshToken);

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
