// Entry point for the TypeORM CLI (`npm run migration:*`), run on the
// compiled file in `dist/`.
import { DataSource } from 'typeorm';
import { databaseOptions } from './database.options.js';

export default new DataSource(databaseOptions());
