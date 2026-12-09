import { Controller, Get, HttpStatus, Param, Query, Res } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger';
import type { Response } from 'express';
import { CallbackResultDto } from './dto/subscription.dto.js';
import { SubscriptionsService } from './subscriptions.service.js';

/**
 * Where the provider sends the browser back. No authenticated user here:
 * the signed `state` says which user the subscription is for.
 */
@ApiTags('subscriptions')
@Controller('oauth/callback')
export class OauthCallbackController {
  constructor(private readonly subscriptions: SubscriptionsService) {}

  @Get(':service')
  @ApiOperation({
    summary: 'OAuth2 redirect address, called by the provider.',
    description:
      'Stores the tokens, then redirects to the client address chosen at subscribe time with `service` and `status` in the query. Without a client address, answers with JSON.',
  })
  @ApiQuery({ name: 'code', required: false })
  @ApiQuery({ name: 'state', required: false })
  @ApiQuery({ name: 'error', required: false })
  @ApiFoundResponse({ description: 'Back to the client.' })
  @ApiOkResponse({ type: CallbackResultDto })
  @ApiBadRequestResponse({ description: 'Invalid or expired state.' })
  async callback(
    @Param('service') service: string,
    @Res() response: Response,
    @Query('code') code?: string,
    @Query('state') state?: string,
    @Query('error') error?: string,
  ): Promise<void> {
    const result = await this.subscriptions.complete(service, {
      code,
      state,
      error,
    });
    if (result.returnTo === null) {
      const body: CallbackResultDto = {
        service: result.service,
        status: result.status,
      };
      response.status(HttpStatus.OK).json(body);
      return;
    }
    const url = new URL(result.returnTo);
    url.searchParams.set('service', result.service);
    url.searchParams.set('status', result.status);
    response.redirect(HttpStatus.FOUND, url.toString());
  }
}
