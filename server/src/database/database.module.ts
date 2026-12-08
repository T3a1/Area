import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { databaseOptions } from './database.options.js';

/**
 * PostgreSQL connection (ADR-0003, ADR-0007). Pending migrations run when the
 * server starts, so `docker compose up` always serves an up-to-date schema.
 */
@Module({
  imports: [
    TypeOrmModule.forRootAsync({
      useFactory: () => ({
        ...databaseOptions(),
        migrationsRun: true,
        // Each migration in its own transaction: a failure keeps the ones
        // before it.
        migrationsTransactionMode: 'each',
      }),
    }),
  ],
})
export class DatabaseModule {}
