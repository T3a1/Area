import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Run, Workflow } from '../database/entities/index.js';
import { WorkflowsController } from './workflows.controller.js';
import { WorkflowValidator } from './workflow-validator.js';
import { WorkflowsService } from './workflows.service.js';

/**
 * Workflow CRUD, enable/disable (M10a), save-time validation (M10b) and
 * the latest run of each workflow.
 * Needs `DatabaseModule` and `NodesModule.forRoot()` (global).
 */
@Module({
  imports: [TypeOrmModule.forFeature([Workflow, Run])],
  controllers: [WorkflowsController],
  providers: [WorkflowsService, WorkflowValidator],
  exports: [WorkflowsService],
})
export class WorkflowsModule {}
