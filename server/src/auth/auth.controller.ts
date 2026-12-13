import {
  Body,
  Controller,
  Headers,
  HttpCode,
  Post,
  UsePipes,
  ValidationPipe,
} from '@nestjs/common';
import {
  ApiAcceptedResponse,
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { AuthService } from './auth.service.js';
import { bearerToken } from './auth.guard.js';
import {
  ConfirmDto,
  LoginDto,
  RegisterDto,
  SessionDto,
} from './dto/auth.dto.js';
import { Public } from './public.js';

@ApiTags('auth')
@Controller('auth')
// Declared here: the application has no global pipe, so without it no DTO
// rule of these routes would run.
@UsePipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true }))
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Public()
  @Post('register')
  @HttpCode(202)
  @ApiOperation({
    summary: 'Create an account and send a confirmation mail',
    description:
      'Answers the same way whether the address is new or already used, so it does not reveal who has an account.',
  })
  @ApiAcceptedResponse({ description: 'Request accepted.' })
  @ApiBadRequestResponse({ description: 'Invalid email or password.' })
  async register(@Body() body: RegisterDto): Promise<void> {
    await this.auth.register(body.email, body.password);
  }

  @Public()
  @Post('confirm')
  @HttpCode(204)
  @ApiOperation({ summary: 'Confirm an email address with the mailed token' })
  @ApiNoContentResponse({ description: 'Account activated.' })
  @ApiBadRequestResponse({
    description: 'The token is unknown, expired or already used.',
  })
  async confirm(@Body() body: ConfirmDto): Promise<void> {
    await this.auth.confirm(body.token);
  }

  @Public()
  @Post('login')
  @HttpCode(200)
  @ApiOperation({
    summary: 'Log in with email and password',
    description:
      'Returns a bearer token valid for 7 days. A wrong email or password always gets the same 401; 403 is only answered after a correct password.',
  })
  @ApiOkResponse({ type: SessionDto })
  @ApiUnauthorizedResponse({ description: 'Wrong email or password.' })
  @ApiForbiddenResponse({ description: 'The email address is not confirmed.' })
  async login(@Body() body: LoginDto): Promise<SessionDto> {
    const { token, expiresAt } = await this.auth.login(
      body.email,
      body.password,
    );
    return { token, expiresAt: expiresAt.toISOString() };
  }

  /** Not public: the guard checks the session this call revokes. */
  @Post('logout')
  @HttpCode(204)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Revoke the current session' })
  @ApiNoContentResponse({ description: 'Session revoked.' })
  @ApiUnauthorizedResponse({ description: 'No valid session.' })
  async logout(@Headers('authorization') header?: string): Promise<void> {
    const token = bearerToken(header);
    if (token) await this.auth.logout(token);
  }
}
