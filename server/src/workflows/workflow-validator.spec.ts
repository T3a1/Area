// `then` is the ADR-0008 field name (an array), not a promise method.
/* oxlint-disable unicorn/no-thenable */
import { NodeRegistry } from '../nodes/node-registry.service.js';
import { parseTemplate } from './key-path.js';
import { DEMO_NODES } from './testing/demo-nodes.js';
import { demoDefinition } from './testing/workflow-fixtures.js';
import {
  MAX_STEPS,
  WorkflowValidator,
  type StepDefinition,
  type WorkflowDefinition,
} from './workflow-validator.js';

const validator = new WorkflowValidator(
  new NodeRegistry(DEMO_NODES.map((Node) => new Node())),
);

function step(
  id: string,
  params: Record<string, unknown> = { channel: 'c', content: 'x' },
  service = 'discord',
  reaction = 'post_message',
): StepDefinition {
  return { id, service, reaction, params };
}

function definition(
  override: Partial<WorkflowDefinition> = {},
): WorkflowDefinition {
  return { ...(demoDefinition() as WorkflowDefinition), ...override };
}

const validate = (override: Partial<WorkflowDefinition> = {}) =>
  validator.validate(definition(override));

/** Paths of the errors, to keep the assertions short. */
const paths = (override: Partial<WorkflowDefinition> = {}) =>
  validate(override).map((e) => e.path);

describe('parseTemplate', () => {
  it('finds key paths and tells a whole placeholder from text', () => {
    expect(parseTemplate('{{ trigger.labels.0 }}')).toEqual({
      keyPaths: [
        { raw: 'trigger.labels.0', id: 'trigger', path: ['labels', '0'] },
      ],
      whole: true,
      malformed: [],
    });
    const text = parseTemplate('Bug {{trigger.title}} at {{ trigger.url }}');
    expect(text.whole).toBe(false);
    expect(text.keyPaths.map((k) => k.raw)).toEqual([
      'trigger.title',
      'trigger.url',
    ]);
  });

  it.each([
    ['{{ trigger }}'],
    ['{{ }}'],
    ['{{ Trigger.title }}'],
    ['{{ trigger..title }}'],
    ['{{ trigger.title'],
    ['trigger.title }}'],
  ])('reports %s as malformed', (value) => {
    expect(parseTemplate(value).malformed).not.toEqual([]);
  });
});

describe('WorkflowValidator', () => {
  it('accepts the demo workflow', () => {
    expect(validate()).toEqual([]);
  });

  it('accepts the full ADR-0008 example: step outputs, types, else', () => {
    expect(
      validate({
        then: [
          step('alert', {
            channel: 'alerts',
            content: 'Bug: {{ trigger.title }} {{ trigger.url }}',
            mode: 'embed',
          }),
          step(
            'meeting',
            {
              title: 'Fix {{ trigger.title }}',
              start: 'tomorrow 10:00',
              duration: '{{ trigger.number }}',
              attendees: '{{ trigger.labels }}',
            },
            'google_calendar',
            'create_event',
          ),
          step(
            'ack',
            {
              issue: '{{ trigger.number }}',
              body: 'Scheduled for {{ meeting.start }} by {{ trigger.author.login }}',
            },
            'github',
            'comment_issue',
          ),
        ],
        else: [
          step('todo', {
            channel: 'triage',
            content: '{{ trigger.labels.0 }}',
          }),
        ],
      }),
    ).toEqual([]);
  });

  it('refuses an unknown version', () => {
    expect(paths({ version: 2 })).toEqual(['version']);
  });

  describe('unknown nodes', () => {
    it('points at the service when the service is unknown', () => {
      const trigger = { ...definition().trigger, service: 'gitlab' };
      expect(validate({ trigger })).toEqual([
        { path: 'trigger.service', message: 'unknown service "gitlab"' },
      ]);
    });

    it('points at the Action when the service has no such Action', () => {
      const trigger = { ...definition().trigger, action: 'pr_merged' };
      expect(paths({ trigger })).toEqual(['trigger.action']);
    });

    it('refuses an Action used as a REAction', () => {
      expect(
        paths({ then: [step('a', {}, 'github', 'issue_opened')] }),
      ).toEqual(['then.0.reaction']);
    });

    it('points at the step service or REAction', () => {
      expect(
        paths({
          then: [
            step('a', {}, 'slack', 'post_message'),
            step('b', {}, 'discord', 'delete_message'),
          ],
        }),
      ).toEqual(['then.0.service', 'then.1.reaction']);
    });

    it('does not report key paths to the output of an unknown step', () => {
      expect(
        paths({
          then: [
            step('a', {}, 'slack', 'post_message'),
            step('b', { channel: '{{ a.ts }}', content: 'x' }),
          ],
        }),
      ).toEqual(['then.0.service']);
    });
  });

  describe('params', () => {
    it.each([
      [
        'a missing field',
        { channel: 'c' },
        'then.0.params.content',
        'is required',
      ],
      [
        'an unknown field',
        { channel: 'c', content: 'x', tts: true },
        'then.0.params.tts',
        'unknown field',
      ],
      [
        'a wrong type',
        { channel: 3, content: 'x' },
        'then.0.params.channel',
        'expected string',
      ],
      [
        'a value outside the enum',
        { channel: 'c', content: 'x', mode: 'loud' },
        'then.0.params.mode',
        'must be one of plain, embed',
      ],
    ])('refuses %s', (_label, params, path, message) => {
      expect(validate({ then: [step('a', params)] })).toEqual([
        { path, message },
      ]);
    });

    it('checks the trigger params too', () => {
      const trigger = { ...definition().trigger, params: {} };
      expect(paths({ trigger })).toEqual(['trigger.params.repository']);
    });

    it('checks the elements of an array param', () => {
      const params = { title: 't', start: 's', attendees: ['a', 2] };
      expect(
        paths({
          then: [step('a', params, 'google_calendar', 'create_event')],
        }),
      ).toEqual(['then.0.params.attendees.1']);
    });
  });

  describe('key paths', () => {
    const content = (value: string) =>
      validate({ then: [step('a', { channel: 'c', content: value })] });

    it('refuses a field the trigger does not produce', () => {
      expect(content('Bug {{ trigger.body }}')).toEqual([
        {
          path: 'then.0.params.content',
          message: 'key path "trigger.body": "trigger" does not produce "body"',
        },
      ]);
    });

    it.each([
      ['an array index on a non-array', '{{ trigger.title.0 }}'],
      ['a field below a string', '{{ trigger.url.host }}'],
      ['a non-numeric array index', '{{ trigger.labels.first }}'],
      ['an undeclared nested field', '{{ trigger.author.email }}'],
    ])('refuses %s', (_label, value) => {
      expect(content(value)).toHaveLength(1);
    });

    it('refuses a malformed placeholder', () => {
      expect(content('{{ trigger }}')[0].message).toMatch(/malformed/);
      expect(content('Bug {{ trigger.title')[0].message).toMatch(/malformed/);
    });

    it('refuses a step that is not before, or in the other list', () => {
      const errors = validate({
        then: [
          step('a', { channel: 'c', content: '{{ b.message_id }}' }),
          step('b'),
        ],
        else: [step('c', { channel: 'c', content: '{{ a.message_id }}' })],
      });
      expect(errors.map((e) => [e.path, e.message])).toEqual([
        [
          'then.0.params.content',
          'key path "b.message_id": "b" is not in scope here',
        ],
        [
          'else.0.params.content',
          'key path "a.message_id": "a" is not in scope here',
        ],
      ]);
    });

    it('refuses a step reading itself', () => {
      expect(
        paths({
          then: [step('a', { channel: 'c', content: '{{ a.message_id }}' })],
        }),
      ).toEqual(['then.0.params.content']);
    });

    it('refuses key paths in the trigger params', () => {
      const trigger = {
        ...definition().trigger,
        params: { repository: '{{ trigger.title }}' },
      };
      expect(paths({ trigger })).toEqual(['trigger.params.repository']);
    });

    it('accepts a step output from an earlier step', () => {
      expect(
        validate({
          then: [
            step('a'),
            step('b', { channel: 'c', content: '{{ a.message_id }}' }),
          ],
        }),
      ).toEqual([]);
    });

    describe('a whole placeholder keeps its type', () => {
      const comment = (issue: string) =>
        validate({
          then: [step('a', { issue, body: 'b' }, 'github', 'comment_issue')],
        });
      const event = (duration: string) =>
        validate({
          then: [
            step(
              'a',
              { title: 't', start: 's', duration },
              'google_calendar',
              'create_event',
            ),
          ],
        });

      it('accepts a matching type, and integer where number is expected', () => {
        expect(comment('{{ trigger.number }}')).toEqual([]);
        expect(event('{{ trigger.number }}')).toEqual([]);
      });

      it('refuses another type', () => {
        expect(comment('{{ trigger.title }}')).toEqual([
          {
            path: 'then.0.params.issue',
            message: 'expected integer, key path reads string',
          },
        ]);
        expect(
          paths({
            then: [
              step('a', { channel: '{{ trigger.labels }}', content: 'x' }),
            ],
          }),
        ).toEqual(['then.0.params.channel']);
      });

      it('refuses text with key paths where a string is not expected', () => {
        expect(comment('#{{ trigger.number }}')).toEqual([
          {
            path: 'then.0.params.issue',
            message: 'expected integer, text with key paths is a string',
          },
        ]);
      });
    });
  });

  describe('step ids and lists', () => {
    it('refuses a duplicate id, across then and else', () => {
      expect(
        paths({ then: [step('a'), step('a')], else: [step('a')] }),
      ).toEqual(['then.1.id', 'else.0.id']);
    });

    it('refuses "trigger" as a step id', () => {
      expect(validate({ then: [step('trigger')] })).toEqual([
        { path: 'then.0.id', message: '"trigger" is reserved' },
      ]);
    });

    it(`refuses more than ${MAX_STEPS} steps in one list`, () => {
      const many = Array.from({ length: MAX_STEPS + 1 }, (_, i) =>
        step(`s${i}`),
      );
      expect(paths({ then: many })).toEqual(['then']);
      expect(paths({ then: many.slice(1) })).toEqual([]);
    });
  });

  describe('condition', () => {
    const comparison = {
      left: '{{ trigger.title }}',
      operator: 'contains',
      right: 'critical',
    };
    const condition = (value: unknown) => validate({ condition: value });

    it.each([
      ['null', null],
      ['absent', undefined],
      ['one comparison', comparison],
      ['an all group', { all: [comparison, comparison] }],
      [
        'exists without right',
        { left: '{{ trigger.labels }}', operator: 'exists' },
      ],
      [
        'gt on an integer',
        { left: '{{ trigger.number }}', operator: 'gt', right: 3 },
      ],
    ])('accepts %s', (_label, value) => {
      expect(condition(value)).toEqual([]);
    });

    it.each([
      [
        'an unknown operator',
        { ...comparison, operator: 'matches' },
        'condition.operator',
      ],
      ['a missing left', { operator: 'equals', right: 'x' }, 'condition.left'],
      ['a missing right', { left: 'x', operator: 'equals' }, 'condition.right'],
      [
        'a right with exists',
        { left: 'x', operator: 'exists', right: 'y' },
        'condition.right',
      ],
      ['an unknown field', { ...comparison, not: true }, 'condition.not'],
      [
        'a nested group',
        { any: [comparison, { all: [comparison] }] },
        'condition.any.1',
      ],
      ['an empty group', { all: [] }, 'condition.all'],
      [
        'a group with two keys',
        { all: [comparison], any: [comparison] },
        'condition',
      ],
      ['a group item that is not an object', { any: ['x'] }, 'condition.any.0'],
      ['a list', [comparison], 'condition'],
      [
        'a field the trigger does not produce',
        { ...comparison, left: '{{ trigger.body }}' },
        'condition.left',
      ],
      [
        'a step output (only the trigger is in scope)',
        { ...comparison, right: '{{ alert.message_id }}' },
        'condition.right',
      ],
    ])('refuses %s', (_label, value, path) => {
      expect(condition(value).map((e) => e.path)).toEqual([path]);
    });
  });
});
