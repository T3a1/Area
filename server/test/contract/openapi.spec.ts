import { readFile, writeFile } from 'node:fs/promises';
import { Global, type INestApplication, Module } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { getDataSourceToken } from '@nestjs/typeorm';
import type { OpenAPIObject } from '@nestjs/swagger';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { AppModule } from '../../src/app.module.js';
import { DatabaseModule } from '../../src/database/database.module.js';
import {
  buildOpenApiDocument,
  DOCS_PATH,
  setupOpenApi,
} from '../../src/openapi/openapi.js';

/**
 * Contract test (M14): the committed `openapi.json` must be exactly the
 * description the code produces. The web and mobile clients generate their
 * API types from that file (ADR-0009), so a route or DTO change that is not
 * exported here would break them silently.
 *
 * To update the file after an intended API change:
 *   UPDATE_OPENAPI=1 npx vitest run test/contract
 */
const CONTRACT_FILE = new URL(
  '../../src/openapi/openapi.json',
  import.meta.url,
);
const UPDATE_HINT =
  'The API changed but src/openapi/openapi.json did not. Run ' +
  '`UPDATE_OPENAPI=1 npx vitest run test/contract` in server/ and commit the file.';

/**
 * Stands in for PostgreSQL: the description only reads routes and DTOs, so
 * repositories are empty objects and no connection is opened.
 */
@Global()
@Module({
  providers: [
    {
      provide: getDataSourceToken(),
      useValue: {
        options: { type: 'postgres' },
        entityMetadatas: [],
        getRepository: () => ({}),
      },
    },
  ],
  exports: [getDataSourceToken()],
})
class FakeDatabaseModule {}

describe('OpenAPI contract', () => {
  let app: INestApplication<App>;
  let document: OpenAPIObject;

  beforeAll(async () => {
    const module = await Test.createTestingModule({ imports: [AppModule] })
      .overrideModule(DatabaseModule)
      .useModule(FakeDatabaseModule)
      .compile();
    app = module.createNestApplication();
    document = buildOpenApiDocument(app);
    setupOpenApi(app, document);
    await app.init();
  });

  afterAll(async () => {
    await app?.close();
  });

  it('matches the committed openapi.json', async () => {
    const generated = `${JSON.stringify(document, null, 2)}\n`;
    if (process.env.UPDATE_OPENAPI) {
      await writeFile(CONTRACT_FILE, generated);
    }
    const committed = await readFile(CONTRACT_FILE, 'utf8').catch(() => '');
    expect(generated, UPDATE_HINT).toBe(committed);
  });

  it('serves the same document and Swagger UI', async () => {
    const json = await request(app.getHttpServer())
      .get(`/${DOCS_PATH}-json`)
      .expect(200);
    expect(json.body).toEqual(document);

    await request(app.getHttpServer())
      .get(`/${DOCS_PATH}`)
      .expect(200)
      .expect('Content-Type', /html/);
  });
});
