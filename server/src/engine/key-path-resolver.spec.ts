import {
  MissingKeyPathError,
  resolveParams,
  resolveString,
} from './key-path-resolver.js';

const outputs = {
  trigger: {
    title: 'Crash on save',
    number: 42,
    labels: ['bug', 'critical'],
    author: { login: 'ada' },
    closed: false,
    assignee: null,
  },
  meeting: { start: '2026-12-11T10:00:00Z' },
};

describe('resolveString', () => {
  it('returns a string without placeholders as it is', () => {
    expect(resolveString('plain text', outputs)).toBe('plain text');
  });

  it('keeps the JSON type of a string that is one placeholder', () => {
    expect(resolveString('{{ trigger.number }}', outputs)).toBe(42);
    expect(resolveString('{{trigger.labels}}', outputs)).toEqual([
      'bug',
      'critical',
    ]);
    expect(resolveString('{{ trigger.author }}', outputs)).toEqual({
      login: 'ada',
    });
    expect(resolveString('{{ trigger.closed }}', outputs)).toBe(false);
    expect(resolveString('{{ trigger.assignee }}', outputs)).toBeNull();
  });

  it('converts values to text inside a longer string', () => {
    expect(
      resolveString(
        'Bug #{{ trigger.number }}: {{ trigger.title }} {{ trigger.labels }}',
        outputs,
      ),
    ).toBe('Bug #42: Crash on save ["bug","critical"]');
    expect(resolveString('by {{ trigger.assignee }}.', outputs)).toBe('by .');
  });

  it('reads array items and nested fields', () => {
    expect(resolveString('{{ trigger.labels.1 }}', outputs)).toBe('critical');
    expect(resolveString('@{{ trigger.author.login }}', outputs)).toBe('@ada');
  });

  it('reads the output of an earlier step', () => {
    expect(resolveString('At {{ meeting.start }}', outputs)).toBe(
      'At 2026-12-11T10:00:00Z',
    );
  });

  it.each([
    ['{{ trigger.missing }}', 'trigger.missing'],
    ['Hi {{ trigger.author.name }}', 'trigger.author.name'],
    ['{{ trigger.labels.5 }}', 'trigger.labels.5'],
    ['{{ later.value }}', 'later.value'],
    ['{{ trigger.title.length }}', 'trigger.title.length'],
  ])('throws when %s reads nothing', (template, keyPath) => {
    expect(() => resolveString(template, outputs)).toThrow(
      new MissingKeyPathError(keyPath),
    );
  });

  it('does not read inherited properties', () => {
    expect(() => resolveString('{{ trigger.constructor }}', outputs)).toThrow(
      MissingKeyPathError,
    );
  });
});

describe('resolveParams', () => {
  it('resolves strings at every depth and keeps other values', () => {
    expect(
      resolveParams(
        {
          content: 'Bug: {{ trigger.title }}',
          issue: '{{ trigger.number }}',
          retries: 3,
          silent: true,
          extra: null,
          embed: {
            title: '{{ trigger.title }}',
            tags: ['{{ trigger.labels.0 }}', 'x'],
          },
        },
        outputs,
      ),
    ).toEqual({
      content: 'Bug: Crash on save',
      issue: 42,
      retries: 3,
      silent: true,
      extra: null,
      embed: { title: 'Crash on save', tags: ['bug', 'x'] },
    });
  });

  it('throws if any key path reads nothing', () => {
    expect(() =>
      resolveParams({ embed: { body: '{{ trigger.body }}' } }, outputs),
    ).toThrow('Key path {{ trigger.body }} resolves to nothing');
  });
});
