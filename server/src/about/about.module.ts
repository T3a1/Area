import { Module } from '@nestjs/common';
import { AboutController } from './about.controller.js';
import { AboutService } from './about.service.js';

/** Serves `GET /about.json`. Needs `NodesModule` (global) in the app. */
@Module({
  controllers: [AboutController],
  providers: [AboutService],
})
export class AboutModule {}
