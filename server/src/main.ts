import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
import { buildOpenApiDocument, setupOpenApi } from './openapi/openapi.js';

const DEFAULT_PORT = 8080;

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.enableShutdownHooks();
  // The web client can point at any server (its login page asks for the address), so it may run on
  // another origin. Sessions are bearer tokens, never cookies: allowing every origin exposes nothing.
  app.enableCors();
  setupOpenApi(app, buildOpenApiDocument(app));
  await app.listen(Number(process.env.PORT ?? DEFAULT_PORT), '0.0.0.0');
}
await bootstrap();
