import { Module } from '@nestjs/common';
import { AboutModule } from './about/about.module.js';
import { DatabaseModule } from './database/database.module.js';
import { EngineModule } from './engine/engine.module.js';
import { HealthModule } from './health/health.module.js';
import { NodesModule } from './nodes/nodes.module.js';
import { NODE_CLASSES } from './nodes/nodes.list.js';
import { SERVICE_PROVIDERS } from './nodes/services/service-providers.js';
import { OauthModule } from './oauth/oauth.module.js';
import { WorkflowsModule } from './workflows/workflows.module.js';

@Module({
  imports: [
    DatabaseModule,
    HealthModule,
    OauthModule,
    NodesModule.forRoot(NODE_CLASSES, {
      imports: [OauthModule],
      providers: SERVICE_PROVIDERS,
    }),
    AboutModule,
    WorkflowsModule,
    EngineModule,
  ],
})
export class AppModule {}
