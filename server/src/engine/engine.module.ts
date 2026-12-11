import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Run, Workflow } from '../database/entities/index.js';
import { WorkflowEngine } from './workflow-engine.service.js';

/**
 * The workflow engine (M11). Needs `DatabaseModule` and
 * `NodesModule.forRoot()` (global). Used by the hook scheduler (M12).
 */
@Module({
  imports: [TypeOrmModule.forFeature([Run, Workflow])],
  providers: [WorkflowEngine],
  exports: [WorkflowEngine],
})
export class EngineModule {}
