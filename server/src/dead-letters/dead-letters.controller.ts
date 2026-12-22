import {
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  NotImplementedException,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  ValidationPipe,
} from '@nestjs/common';
import {
  ApiAcceptedResponse,
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import {
  type AuthenticatedUser,
  CurrentUser,
} from '../workflows/current-user.js';
import {
  DeadLetterPageDto,
  ListDeadLettersQueryDto,
} from './dead-letter.dto.js';

const NOT_IMPLEMENTED = 'Not implemented yet (ENG-RETRY, F06a).';

const query = new ValidationPipe({
  whitelist: true,
  forbidNonWhitelisted: true,
  transform: true,
  expectedType: ListDeadLettersQueryDto,
});

/**
 * Trigger events the engine gave up on (ENG-RETRY, ADR-0007), and their
 * replay. Contract only (F23): every route answers 501 until F06a.
 */
@ApiTags('dead-letters')
@ApiUnauthorizedResponse({ description: 'No authenticated user.' })
@ApiResponse({
  status: HttpStatus.NOT_IMPLEMENTED,
  description: NOT_IMPLEMENTED,
})
@Controller('dead-letters')
export class DeadLettersController {
  @Get()
  @ApiOperation({
    summary: "List the user's dead letters",
    description:
      'Trigger events whose workflow could not run after every retry.',
  })
  @ApiOkResponse({ type: DeadLetterPageDto })
  @ApiBadRequestResponse({
    description: 'Invalid `workflowId`, `limit` or `before`.',
  })
  list(
    @CurrentUser() _user: AuthenticatedUser,
    @Query(query) _params: ListDeadLettersQueryDto,
  ): DeadLetterPageDto {
    throw new NotImplementedException(NOT_IMPLEMENTED);
  }

  @Post(':id/replay')
  @HttpCode(HttpStatus.ACCEPTED)
  @ApiOperation({
    summary: 'Replay a dead letter',
    description:
      'Queues the event again with a fresh attempt count; the new run shows in the run history of its workflow.',
  })
  @ApiAcceptedResponse({ description: 'Queued; it leaves the dead letters.' })
  @ApiNotFoundResponse({
    description: 'No dead letter with this id for this user.',
  })
  @ApiConflictResponse({
    description: 'The event is not a dead letter (any more).',
  })
  replay(
    @CurrentUser() _user: AuthenticatedUser,
    @Param('id', new ParseUUIDPipe()) _id: string,
  ): void {
    throw new NotImplementedException(NOT_IMPLEMENTED);
  }
}
