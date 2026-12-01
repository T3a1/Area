import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { WorkflowEntity } from './workflows/workflow.entity.js';
import { WorkflowsModule } from './workflows/workflows.module.js';

@Module({
  imports: [
    TypeOrmModule.forRoot({
      type: 'postgres',
      // Spike default matches docker-compose.yml; override with DATABASE_URL.
      url:
        process.env.DATABASE_URL ??
        'postgres://spike:spike@localhost:5432/spike',
      entities: [WorkflowEntity],
      // Spike only: creates the table on start. The MVP uses migrations.
      synchronize: true,
    }),
    WorkflowsModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
