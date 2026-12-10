import {
  evaluateComparison,
  evaluateCondition,
  type Comparison,
} from './condition.js';

const outputs = {
  trigger: {
    title: 'Crash on save: critical',
    labels: ['bug', 'p1'],
    count: 5,
    countText: '5',
    author: { login: 'ada' },
    assignee: null,
  },
};

const is = (
  left: unknown,
  operator: Comparison['operator'],
  right?: unknown,
): boolean => evaluateComparison({ left, operator, right }, outputs);

describe('evaluateComparison', () => {
  it('equals / not_equals compare values with their JSON type', () => {
    expect(is('{{ trigger.count }}', 'equals', 5)).toBe(true);
    expect(is('{{ trigger.count }}', 'equals', '5')).toBe(false);
    expect(is('{{ trigger.author }}', 'equals', { login: 'ada' })).toBe(true);
    expect(is('{{ trigger.author.login }}', 'not_equals', 'bob')).toBe(true);
    expect(is('{{ trigger.author.login }}', 'not_equals', 'ada')).toBe(false);
  });

  it('contains: substring of a string, item of an array', () => {
    expect(is('{{ trigger.title }}', 'contains', 'critical')).toBe(true);
    expect(is('{{ trigger.title }}', 'contains', 'minor')).toBe(false);
    expect(is('{{ trigger.labels }}', 'contains', 'bug')).toBe(true);
    expect(is('{{ trigger.labels }}', 'contains', 'critical')).toBe(false);
    expect(is('{{ trigger.count }}', 'contains', '5')).toBe(false);
    expect(is('{{ trigger.title }}', 'contains', { a: 1 })).toBe(false);
  });

  it('exists: the key path reads a value that is not null', () => {
    expect(is('{{ trigger.title }}', 'exists')).toBe(true);
    expect(is('{{ trigger.missing }}', 'exists')).toBe(false);
    expect(is('{{ trigger.assignee }}', 'exists')).toBe(false);
  });

  it('gt / lt compare numbers and numeric strings', () => {
    expect(is('{{ trigger.count }}', 'gt', 3)).toBe(true);
    expect(is('{{ trigger.count }}', 'gt', 5)).toBe(false);
    expect(is('{{ trigger.countText }}', 'lt', '10')).toBe(true);
    expect(is('{{ trigger.title }}', 'gt', 1)).toBe(false);
    expect(is('{{ trigger.count }}', 'lt', '')).toBe(false);
  });

  it('a key path that reads nothing makes the comparison false', () => {
    expect(is('{{ trigger.missing }}', 'equals', 'x')).toBe(false);
    expect(is('{{ trigger.missing }}', 'not_equals', 'x')).toBe(false);
    expect(is('{{ trigger.missing }}', 'contains', 'x')).toBe(false);
    expect(is('{{ trigger.title }}', 'not_equals', '{{ trigger.nope }}')).toBe(
      false,
    );
  });

  it('resolves key paths on the right side too', () => {
    expect(is('{{ trigger.count }}', 'equals', '{{ trigger.count }}')).toBe(
      true,
    );
    expect(is('Ticket by {{ trigger.author.login }}', 'contains', 'ada')).toBe(
      true,
    );
  });
});

describe('evaluateCondition', () => {
  const yes: Comparison = {
    left: '{{ trigger.title }}',
    operator: 'contains',
    right: 'critical',
  };
  const no: Comparison = {
    left: '{{ trigger.labels }}',
    operator: 'contains',
    right: 'critical',
  };

  it('holds when there is no condition', () => {
    expect(evaluateCondition(null, outputs)).toBe(true);
    expect(evaluateCondition(undefined, outputs)).toBe(true);
  });

  it('evaluates a single comparison', () => {
    expect(evaluateCondition(yes, outputs)).toBe(true);
    expect(evaluateCondition(no, outputs)).toBe(false);
  });

  it('all: every comparison holds', () => {
    expect(evaluateCondition({ all: [yes, yes] }, outputs)).toBe(true);
    expect(evaluateCondition({ all: [yes, no] }, outputs)).toBe(false);
  });

  it('any: at least one comparison holds', () => {
    expect(evaluateCondition({ any: [no, yes] }, outputs)).toBe(true);
    expect(evaluateCondition({ any: [no, no] }, outputs)).toBe(false);
  });
});
