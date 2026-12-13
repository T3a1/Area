import { Controller, Get } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { AuthService } from './auth.service.js';
import { CurrentUser, type AuthenticatedUser } from './current-user.js';
import { UserDto } from './dto/auth.dto.js';

/** The signed-in user's account. Not public: the global guard checks the session. */
@ApiTags('auth')
@Controller('me')
export class MeController {
  constructor(private readonly auth: AuthService) {}

  @Get()
  @ApiBearerAuth()
  @ApiOperation({ summary: 'The account of the signed-in user' })
  @ApiOkResponse({ type: UserDto })
  @ApiUnauthorizedResponse({ description: 'No valid session.' })
  async me(@CurrentUser() user: AuthenticatedUser): Promise<UserDto> {
    const { id, email, createdAt } = await this.auth.profile(user.id);
    return { id, email, createdAt: createdAt.toISOString() };
  }
}
