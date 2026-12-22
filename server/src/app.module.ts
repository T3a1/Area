import { Module } from '@nestjs/common';
import { ScheduleModule } from '@nestjs/schedule';
import { AboutModule } from './about/about.module.js';
import { AuthModule } from './auth/auth.module.js';
import { DeadLettersModule } from './dead-letters/dead-letters.module.js';
import { DatabaseModule } from './database/database.module.js';
import { EngineModule } from './engine/engine.module.js';
import { HealthModule } from './health/health.module.js';
import { HooksModule } from './hooks/hooks.module.js';
import { NodesModule } from './nodes/nodes.module.js';
import { NODE_CLASSES } from './nodes/nodes.list.js';
import { SERVICE_PROVIDERS } from './nodes/services/service-providers.js';
import { OauthModule } from './oauth/oauth.module.js';
import { WorkflowsModule } from './workflows/workflows.module.js';

@Module({
  imports: [
    DatabaseModule,
    HealthModule,
    AuthModule,
    OauthModule,
    NodesModule.forRoot(NODE_CLASSES, {
      imports: [OauthModule],
      providers: SERVICE_PROVIDERS,
    }),
    AboutModule,
    WorkflowsModule,
    DeadLettersModule,
    EngineModule,
    ScheduleModule.forRoot(),
    HooksModule,
  ],
})
export class AppModule {}
