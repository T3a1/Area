import { Module } from '@nestjs/common';
import { AboutModule } from './about/about.module.js';
import { DatabaseModule } from './database/database.module.js';
import { HealthModule } from './health/health.module.js';
import { NodesModule } from './nodes/nodes.module.js';
import { WorkflowsModule } from './workflows/workflows.module.js';

@Module({
  imports: [
    DatabaseModule,
    HealthModule,
    NodesModule.forRoot(),
    AboutModule,
    WorkflowsModule,
  ],
})
export class AppModule {}
