import {
  Body,
  Controller,
  Get,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Post,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiCreatedResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiTags,
} from '@nestjs/swagger';
import {
  CreateWorkflowDto,
  ValidationErrorDto,
  WorkflowDto,
} from './workflow.dto.js';
import { WorkflowsService } from './workflows.service.js';

@ApiTags('workflows')
@Controller('workflows')
export class WorkflowsController {
  constructor(private readonly workflows: WorkflowsService) {}

  @Post()
  @ApiCreatedResponse({ type: WorkflowDto })
  @ApiBadRequestResponse({ type: ValidationErrorDto })
  create(@Body() body: CreateWorkflowDto): Promise<WorkflowDto> {
    return this.workflows.create(body);
  }

  @Get(':id')
  @ApiOkResponse({ type: WorkflowDto })
  @ApiNotFoundResponse()
  async findOne(
    @Param('id', new ParseUUIDPipe()) id: string,
  ): Promise<WorkflowDto> {
    const wf = await this.workflows.findOne(id);
    if (!wf) throw new NotFoundException();
    return wf;
  }
}
