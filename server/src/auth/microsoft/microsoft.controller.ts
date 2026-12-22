import {
  Body,
  Controller,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  NotImplementedException,
  Post,
  Query,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiQuery,
  ApiResponse,
  ApiServiceUnavailableResponse,
  ApiTags,
} from '@nestjs/swagger';
import { SessionDto } from '../dto/auth.dto.js';
import { Public } from '../public.js';
import { MicrosoftSessionDto, MicrosoftStartDto } from './microsoft.dto.js';

const NOT_IMPLEMENTED = 'Not implemented yet (F02a).';

/**
 * Microsoft sign-in (OIDC), the same flow as Google. Contract only (F23):
 * every route answers 501 until F02a.
 */
@ApiTags('auth')
@ApiResponse({
  status: HttpStatus.NOT_IMPLEMENTED,
  description: NOT_IMPLEMENTED,
})
@Controller('auth/microsoft')
export class MicrosoftController {
  @Public()
  @Get()
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    summary: 'Start a Microsoft sign-in (open it in a browser)',
    description:
      'Redirects to Microsoft. The browser comes back to `redirect_uri` with `state` and either `code` or `error` (`access_denied`, `account_exists`, `email_not_verified`, `server_error`).',
  })
  @ApiFoundResponse({ description: 'To Microsoft.' })
  @ApiBadRequestResponse({
    description: 'Invalid query or redirect_uri not allowed.',
  })
  @ApiServiceUnavailableResponse({
    description: 'Microsoft sign-in is not configured.',
  })
  start(@Query() _params: MicrosoftStartDto): never {
    throw new NotImplementedException(NOT_IMPLEMENTED);
  }

  @Public()
  @Get('callback')
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'Redirect URI registered at Microsoft' })
  @ApiQuery({ name: 'code', required: false })
  @ApiQuery({ name: 'state', required: false })
  @ApiFoundResponse({ description: 'Back to the client.' })
  @ApiBadRequestResponse({ description: 'Invalid or expired state.' })
  @ApiServiceUnavailableResponse({
    description: 'Microsoft sign-in is not configured.',
  })
  callback(
    @Query('code') _code?: string,
    @Query('state') _state?: string,
  ): never {
    throw new NotImplementedException(NOT_IMPLEMENTED);
  }

  @Public()
  @Post('session')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    summary: 'Trade a Microsoft sign-in code for a session',
    description: 'The code works once and for one minute.',
  })
  @ApiOkResponse({ type: SessionDto })
  @ApiBadRequestResponse({ description: 'The code is not valid.' })
  session(@Body() _input: MicrosoftSessionDto): SessionDto {
    throw new NotImplementedException(NOT_IMPLEMENTED);
  }
}
