import {
  Body,
  Controller,
  Get,
  Header,
  HttpCode,
  Post,
  Query,
  Redirect,
  ValidationPipe,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiQuery,
  ApiServiceUnavailableResponse,
  ApiTags,
} from '@nestjs/swagger';
import { SessionDto } from '../dto/auth.dto.js';
import { Public } from '../public.js';
import { GoogleSessionDto, GoogleStartDto } from './google.dto.js';
import { GoogleService } from './google.service.js';

// Not strict on unknown fields: OAuth libraries also send `client_id` & co.
const query = new ValidationPipe({
  whitelist: true,
  expectedType: GoogleStartDto,
});
const body = new ValidationPipe({
  whitelist: true,
  forbidNonWhitelisted: true,
  expectedType: GoogleSessionDto,
});

@ApiTags('auth')
@Controller('auth/google')
export class GoogleController {
  constructor(private readonly google: GoogleService) {}

  @Public()
  @Get()
  @Redirect()
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    summary: 'Start a Google sign-in (open it in a browser)',
    description:
      'Redirects to Google. The browser comes back to `redirect_uri` with `state` and either `code` or `error` (`access_denied`, `account_exists`, `email_not_verified`, `server_error`).',
  })
  @ApiFoundResponse({ description: 'To Google.' })
  @ApiBadRequestResponse({
    description: 'Invalid query or redirect_uri not allowed.',
  })
  @ApiServiceUnavailableResponse({
    description: 'Google sign-in is not configured.',
  })
  start(@Query(query) params: GoogleStartDto): { url: string } {
    return {
      url: this.google.start(
        params.redirect_uri,
        params.state,
        params.code_challenge,
      ),
    };
  }

  @Public()
  @Get('callback')
  @Redirect()
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'Redirect URI registered at Google' })
  @ApiQuery({ name: 'code', required: false })
  @ApiQuery({ name: 'state', required: false })
  @ApiFoundResponse({ description: 'Back to the client.' })
  @ApiBadRequestResponse({ description: 'Invalid or expired state.' })
  @ApiServiceUnavailableResponse({
    description: 'Google sign-in is not configured.',
  })
  async callback(
    @Query('code') code?: string,
    @Query('state') state?: string,
  ): Promise<{ url: string }> {
    return { url: await this.google.complete(state, code) };
  }

  @Public()
  @Post('session')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    summary: 'Trade a Google sign-in code for a session',
    description: 'The code works once and for one minute.',
  })
  @ApiOkResponse({ type: SessionDto })
  @ApiBadRequestResponse({ description: 'The code is not valid.' })
  async session(@Body(body) input: GoogleSessionDto): Promise<SessionDto> {
    const { token, expiresAt } = await this.google.exchange(
      input.code,
      input.codeVerifier,
    );
    return { token, expiresAt: expiresAt.toISOString() };
  }
}
