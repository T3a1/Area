import { Module } from '@nestjs/common';
import { DeadLettersController } from './dead-letters.controller.js';

/** Dead letters and their replay (ENG-RETRY). Contract only for now (F23). */
@Module({
  controllers: [DeadLettersController],
})
export class DeadLettersModule {}
