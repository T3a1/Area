import type { Workflow } from './describe';

/** Fields a test may set on a fake workflow. */
type Options = {
  id?: string;
  name?: string;
  enabled?: boolean;
  trigger?: string;
  reactions?: string[];
};

/**
 * Builds a workflow as the API returns it, for tests.
 *
 * @param options.id Workflow id, `w1` by default.
 * @param options.name Workflow name, `Bug triage` by default.
 * @param options.enabled `true` by default.
 * @param options.trigger Trigger service id, `github` by default.
 * @param options.reactions Reaction service ids, in order; `['discord']` by default.
 * @returns The workflow.
 */
export function workflow({
  id = 'w1',
  name = 'Bug triage',
  enabled = true,
  trigger = 'github',
  reactions = ['discord'],
}: Options = {}): Workflow {
  return {
    id,
    name,
    enabled,
    createdAt: '2026-12-01T00:00:00.000Z',
    updatedAt: '2026-12-01T00:00:00.000Z',
    definition: {
      version: 1,
      trigger: { id: 'trigger', service: trigger, action: 'new_issue', params: {} },
      then: reactions.map((service, i) => ({
        id: `r${i}`,
        service,
        reaction: 'post_message',
        params: {},
      })),
    },
  };
}
