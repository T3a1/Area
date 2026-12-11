import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
import { buildOpenApiDocument, setupOpenApi } from './openapi/openapi.js';

const DEFAULT_PORT = 8080;

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.enableShutdownHooks();
  setupOpenApi(app, buildOpenApiDocument(app));
  await app.listen(Number(process.env.PORT ?? DEFAULT_PORT), '0.0.0.0');
}
await bootstrap();
