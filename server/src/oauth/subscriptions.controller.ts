import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  UsePipes,
  ValidationPipe,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiServiceUnavailableResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import {
  type AuthenticatedUser,
  CurrentUser,
} from '../workflows/current-user.js';
import {
  AuthorizationDto,
  SubscribeDto,
  SubscriptionDto,
} from './dto/subscription.dto.js';
import { SubscriptionsService } from './subscriptions.service.js';

@ApiTags('subscriptions')
@ApiUnauthorizedResponse({ description: 'No authenticated user.' })
@UsePipes(
  new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
  }),
)
@Controller('subscriptions')
export class SubscriptionsController {
  constructor(private readonly subscriptions: SubscriptionsService) {}

  @Get()
  @ApiOperation({ summary: 'Services the user is subscribed to.' })
  @ApiOkResponse({ type: [SubscriptionDto] })
  async list(
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<SubscriptionDto[]> {
    return (await this.subscriptions.list(user.id)).map((s) =>
      SubscriptionDto.from(s),
    );
  }

  @Post(':service')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Start the OAuth2 flow.',
    description:
      'Returns the provider address to open in a browser. The subscription exists once the provider has sent the user back to the callback.',
  })
  @ApiOkResponse({ type: AuthorizationDto })
  @ApiBadRequestResponse({ description: '`returnTo` is not allowed.' })
  @ApiNotFoundResponse({ description: 'Unknown service.' })
  @ApiServiceUnavailableResponse({
    description: 'The service is not configured on this server.',
  })
  subscribe(
    @CurrentUser() user: AuthenticatedUser,
    @Param('service') service: string,
    @Body() body: SubscribeDto,
  ): AuthorizationDto {
    return {
      authorizeUrl: this.subscriptions.authorizeUrl(
        user.id,
        service,
        body.returnTo,
      ),
    };
  }

  @Delete(':service')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Unsubscribe and delete the stored tokens.' })
  @ApiNoContentResponse()
  @ApiNotFoundResponse({ description: 'No subscription to this service.' })
  async unsubscribe(
    @CurrentUser() user: AuthenticatedUser,
    @Param('service') service: string,
  ): Promise<void> {
    await this.subscriptions.unsubscribe(user.id, service);
  }
}
