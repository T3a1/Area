// `then` is the ADR-0008 field name (an array), not a promise method.
/* oxlint-disable unicorn/no-thenable */
import type { INestApplication } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';

/** Header the test apps read to play the auth guard of M05b. */
export const TEST_USER_HEADER = 'x-test-user';

/** Sets `request.user` from `x-test-user`, like the future auth guard. */
export function useTestUser(app: INestApplication): void {
  app.use((request: Request, _response: Response, next: NextFunction) => {
    const id = request.header(TEST_USER_HEADER);
    if (id) (request as Request & { user?: { id: string } }).user = { id };
    next();
  });
}

/** A valid ADR-0008 definition (the bug triage demo, shortened). */
export function demoDefinition() {
  return {
    version: 1,
    trigger: {
      id: 'trigger',
      service: 'github',
      action: 'issue_opened',
      params: { repository: 'team/area' },
    },
    condition: {
      any: [
        {
          left: '{{ trigger.title }}',
          operator: 'contains',
          right: 'critical',
        },
      ],
    },
    then: [
      {
        id: 'alert',
        service: 'discord',
        reaction: 'post_message',
        params: { channel: 'alerts', content: 'Bug: {{ trigger.title }}' },
      },
    ],
    else: [],
  };
}
