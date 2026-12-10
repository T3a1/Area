import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  UsePipes,
  ValidationPipe,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { type AuthenticatedUser, CurrentUser } from './current-user.js';
import {
  CreateWorkflowDto,
  UpdateWorkflowDto,
  WorkflowDto,
} from './dto/workflow.dto.js';
import {
  InvalidWorkflowDto,
  fromValidationErrors,
} from './dto/workflow-error.dto.js';
import { WorkflowsService } from './workflows.service.js';

const Id = () => Param('id', new ParseUUIDPipe());

@ApiTags('workflows')
@ApiUnauthorizedResponse({ description: 'No authenticated user.' })
@UsePipes(
  new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
    exceptionFactory: fromValidationErrors,
  }),
)
@Controller('workflows')
export class WorkflowsController {
  constructor(private readonly workflows: WorkflowsService) {}

  @Get()
  @ApiOkResponse({ type: [WorkflowDto] })
  async list(@CurrentUser() user: AuthenticatedUser): Promise<WorkflowDto[]> {
    return (await this.workflows.list(user.id)).map((w) => WorkflowDto.from(w));
  }

  @Post()
  @ApiCreatedResponse({ type: WorkflowDto })
  @ApiBadRequestResponse({
    description:
      'Invalid workflow: bad structure, unknown node, params or key path (ADR-0008).',
    type: InvalidWorkflowDto,
  })
  async create(
    @CurrentUser() user: AuthenticatedUser,
    @Body() body: CreateWorkflowDto,
  ): Promise<WorkflowDto> {
    return WorkflowDto.from(await this.workflows.create(user.id, body));
  }

  @Get(':id')
  @ApiOkResponse({ type: WorkflowDto })
  @ApiNotFoundResponse({
    description: 'No workflow with this id for this user.',
  })
  async get(
    @CurrentUser() user: AuthenticatedUser,
    @Id() id: string,
  ): Promise<WorkflowDto> {
    return WorkflowDto.from(await this.workflows.get(user.id, id));
  }

  @Patch(':id')
  @ApiOkResponse({ type: WorkflowDto })
  @ApiBadRequestResponse({
    description:
      'Invalid workflow: bad structure, unknown node, params or key path (ADR-0008).',
    type: InvalidWorkflowDto,
  })
  @ApiNotFoundResponse({
    description: 'No workflow with this id for this user.',
  })
  async update(
    @CurrentUser() user: AuthenticatedUser,
    @Id() id: string,
    @Body() body: UpdateWorkflowDto,
  ): Promise<WorkflowDto> {
    return WorkflowDto.from(await this.workflows.update(user.id, id, body));
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse()
  @ApiNotFoundResponse({
    description: 'No workflow with this id for this user.',
  })
  async remove(
    @CurrentUser() user: AuthenticatedUser,
    @Id() id: string,
  ): Promise<void> {
    await this.workflows.remove(user.id, id);
  }

  @Post(':id/enable')
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ type: WorkflowDto })
  @ApiNotFoundResponse({
    description: 'No workflow with this id for this user.',
  })
  async enable(
    @CurrentUser() user: AuthenticatedUser,
    @Id() id: string,
  ): Promise<WorkflowDto> {
    return WorkflowDto.from(await this.workflows.setEnabled(user.id, id, true));
  }

  @Post(':id/disable')
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ type: WorkflowDto })
  @ApiNotFoundResponse({
    description: 'No workflow with this id for this user.',
  })
  async disable(
    @CurrentUser() user: AuthenticatedUser,
    @Id() id: string,
  ): Promise<WorkflowDto> {
    return WorkflowDto.from(
      await this.workflows.setEnabled(user.id, id, false),
    );
  }
}
