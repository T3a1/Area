import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { Run, Workflow } from '../database/entities/index.js';
import { NodesModule } from '../nodes/nodes.module.js';
import { WorkflowValidator } from './workflow-validator.js';
import { WorkflowsController } from './workflows.controller.js';
import { WorkflowsService } from './workflows.service.js';

describe('workflows in the OpenAPI description', () => {
  it('describes every endpoint and the definition format', async () => {
    const module = await Test.createTestingModule({
      imports: [NodesModule.forRoot([])],
      controllers: [WorkflowsController],
      providers: [
        WorkflowsService,
        WorkflowValidator,
        { provide: getRepositoryToken(Workflow), useValue: {} },
        { provide: getRepositoryToken(Run), useValue: {} },
      ],
    }).compile();
    const app = module.createNestApplication();
    await app.init();

    const document = SwaggerModule.createDocument(
      app,
      new DocumentBuilder().build(),
    );
    await app.close();

    expect(Object.keys(document.paths).sort()).toEqual([
      '/workflows',
      '/workflows/{id}',
      '/workflows/{id}/disable',
      '/workflows/{id}/enable',
      '/workflows/{id}/runs',
    ]);
    expect(Object.keys(document.paths['/workflows/{id}']).sort()).toEqual([
      'delete',
      'get',
      'patch',
    ]);
    const schemas = document.components?.schemas ?? {};
    expect(Object.keys(schemas)).toEqual(
      expect.arrayContaining([
        'CreateWorkflowDto',
        'UpdateWorkflowDto',
        'WorkflowDto',
        'LastRunDto',
        'RunPageDto',
        'RunDto',
        'RunStepDto',
        'WorkflowDefinitionDto',
        'TriggerDto',
        'ReactionStepDto',
        'InvalidWorkflowDto',
        'FieldErrorDto',
      ]),
    );
    expect(document.paths['/workflows'].post?.responses['400']).toMatchObject({
      content: {
        'application/json': {
          schema: { $ref: '#/components/schemas/InvalidWorkflowDto' },
        },
      },
    });
    expect(schemas.WorkflowDefinitionDto).toMatchObject({
      required: expect.arrayContaining(['version', 'trigger', 'then']),
    });
  });
});
