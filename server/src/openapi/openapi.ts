import type { INestApplication } from '@nestjs/common';
import {
  DocumentBuilder,
  type OpenAPIObject,
  SwaggerModule,
} from '@nestjs/swagger';

/**
 * URL path of Swagger UI (`/docs`); the JSON document is served at
 * `/${DOCS_PATH}-json`.
 */
export const DOCS_PATH = 'docs';

/**
 * Builds the OpenAPI description of the whole API from the Swagger decorators
 * of every controller and DTO.
 * @param app Nest application whose routes are described; it does not need to
 *   be initialised or listening.
 * @returns The OpenAPI 3.0 document: header (title, version, bearer auth),
 *   paths and component schemas.
 */
export function buildOpenApiDocument(app: INestApplication): OpenAPIObject {
  const config = new DocumentBuilder()
    .setTitle('AREA API')
    .setDescription(
      'Accounts, services, subscriptions and workflows of the AREA platform.',
    )
    .setVersion('1')
    .addBearerAuth()
    .build();
  return SwaggerModule.createDocument(app, config);
}

/**
 * Adds two routes to the application: Swagger UI at `/docs` and the raw JSON
 * document at `/docs-json`. Call it before `app.listen()`.
 *
 * @param app Nest application that serves the documentation.
 * @param document OpenAPI document to serve, from `buildOpenApiDocument()`.
 */
export function setupOpenApi(
  app: INestApplication,
  document: OpenAPIObject,
): void {
  SwaggerModule.setup(DOCS_PATH, app, document);
}
