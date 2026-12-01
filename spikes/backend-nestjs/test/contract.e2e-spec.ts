// Step 5: fails when the implementation and the OpenAPI description disagree.
// The description is generated from the running app (same as /docs-json), then:
//  - every response must use a status code documented for that operation,
//    and its body must match the documented schema;
//  - every body the description says is invalid must be rejected (400),
//    and every body it says is valid must be accepted.
import { INestApplication } from '@nestjs/common';
import { OpenAPIObject } from '@nestjs/swagger';
import { Test } from '@nestjs/testing';
import { Ajv } from 'ajv';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/setup.js';

const ptr = (...parts: string[]) =>
  parts.map((p) => p.replace(/~/g, '~0').replace(/\//g, '~1')).join('/');

describe('OpenAPI contract', () => {
  let app: INestApplication<App>;
  let doc: OpenAPIObject;
  let ajv: Ajv;

  beforeAll(async () => {
    const mod = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = mod.createNestApplication();
    doc = configureApp(app);
    await app.init();
    // OpenAPI 3.0 schemas are close enough to JSON Schema for these DTOs.
    ajv = new Ajv({ strict: false, allErrors: true });
    ajv.addSchema({ ...doc, $id: 'openapi' } as object);
  });

  afterAll(() => app.close());

  function schemaAt(...path: string[]) {
    return ajv.compile({ $ref: `openapi#/${ptr(...path)}` });
  }

  function expectDocumented(
    path: string,
    method: string,
    res: request.Response,
  ) {
    const op = doc.paths[path]?.[method as 'post'];
    expect(op, `${method} ${path} is not documented`).toBeDefined();
    const status = String(res.status);
    expect(
      Object.keys(op!.responses),
      `${method.toUpperCase()} ${path} returned undocumented ${status}`,
    ).toContain(status);
    const content = (op!.responses[status] as { content?: object }).content;
    if (!content) return;
    const validate = schemaAt(
      'paths', path, method, 'responses', status,
      'content', 'application/json', 'schema',
    );
    expect(validate(res.body), ajv.errorsText(validate.errors)).toBe(true);
  }

  const valid = {
    name: 'Notify on new issue',
    trigger: { service: 'svc_a', type: 'issue_opened' },
    reactions: [{ service: 'svc_b', type: 'send_message' }],
  };

  // Invalid variants: drop each required field, plus a few wrong values.
  const invalid: Record<string, unknown>[] = [
    ...['name', 'trigger', 'reactions'].map((k) => {
      const { [k as keyof typeof valid]: _, ...rest } = valid;
      return rest;
    }),
    { ...valid, name: 42 },
    { ...valid, trigger: { service: 'svc_a' } },
    { ...valid, reactions: [] },
    { ...valid, enabled: 'yes' },
  ];

  it('POST /workflows: a body valid per the description is accepted', async () => {
    const reqSchema = schemaAt(
      'paths', '/workflows', 'post', 'requestBody',
      'content', 'application/json', 'schema',
    );
    expect(reqSchema(valid), ajv.errorsText(reqSchema.errors)).toBe(true);

    const res = await request(app.getHttpServer()).post('/workflows').send(valid);
    expect(res.status).toBe(201);
    expectDocumented('/workflows', 'post', res);
  });

  it.each(invalid.map((b) => [JSON.stringify(b), b]))(
    'POST /workflows: invalid per the description → 400 %s',
    async (_, body) => {
      const reqSchema = schemaAt(
        'paths', '/workflows', 'post', 'requestBody',
        'content', 'application/json', 'schema',
      );
      expect(reqSchema(body), 'test case is not invalid per the description').toBe(false);

      const res = await request(app.getHttpServer()).post('/workflows').send(body);
      expect(res.status).toBe(400);
      expectDocumented('/workflows', 'post', res);
    },
  );

  it('GET /workflows/{id}: responses match the description', async () => {
    const created = await request(app.getHttpServer()).post('/workflows').send(valid);
    const found = await request(app.getHttpServer()).get(`/workflows/${created.body.id}`);
    expect(found.status).toBe(200);
    expect(found.body).toEqual(created.body);
    expectDocumented('/workflows/{id}', 'get', found);

    const missing = await request(app.getHttpServer()).get(
      '/workflows/00000000-0000-4000-8000-000000000000',
    );
    expect(missing.status).toBe(404);
    expectDocumented('/workflows/{id}', 'get', missing);
  });
});
