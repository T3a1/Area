import type { DataSourceOptions } from 'typeorm';
import { entities } from './entities/index.js';
import { migrations } from './migrations/index.js';

/**
 * Connection options shared by the Nest module and the TypeORM CLI.
 * `synchronize` is always false: the schema only changes through migrations
 * (ADR-0007).
 */
export function databaseOptions(
  url = process.env.DATABASE_URL,
): DataSourceOptions {
  if (!url) {
    throw new Error('DATABASE_URL is not set');
  }
  return {
    type: 'postgres',
    url,
    entities,
    migrations,
    migrationsTableName: 'migrations',
    synchronize: false,
  };
}
