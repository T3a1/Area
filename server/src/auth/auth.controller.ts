import { Body, Controller, HttpCode, Post } from '@nestjs/common';
import {
  ApiAcceptedResponse,
  ApiBadRequestResponse,
  ApiNoContentResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { AuthService } from './auth.service.js';
import { ConfirmDto, RegisterDto } from './dto/auth.dto.js';

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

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
}
