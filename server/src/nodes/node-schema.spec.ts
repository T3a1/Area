import {
  checkSchema,
  schemaAt,
  validateValue,
  type ObjectSchema,
} from './node-schema.js';

const message: ObjectSchema = {
  type: 'object',
  required: ['channel', 'content'],
  properties: {
    channel: { type: 'string' },
    content: { type: 'string' },
    priority: { type: 'string', enum: ['low', 'high'] },
    count: { type: 'integer' },
    labels: { type: 'array', items: { type: 'string' } },
    author: {
      type: 'object',
      required: ['login'],
      properties: { login: { type: 'string' } },
    },
  },
};

describe('checkSchema', () => {
  it('accepts a schema using only allowed keywords', () => {
    expect(checkSchema(message)).toEqual([]);
  });

  it('rejects a keyword outside the ADR-0011 subset', () => {
    expect(
      checkSchema({
        type: 'object',
        properties: { a: { type: 'string', pattern: 'x' } },
      }),
    ).toEqual([
      {
        path: 'a',
        message: 'keyword "pattern" is not allowed for type string',
      },
    ]);
  });

  it('rejects an unknown type and a list of types', () => {
    expect(checkSchema({ type: 'date' })).toHaveLength(1);
    expect(checkSchema({ type: ['string', 'null'] })).toHaveLength(1);
  });

  it('rejects an array without items and a required field not declared', () => {
    expect(checkSchema({ type: 'array' })).toEqual([
      { path: '', message: 'array schema needs "items"' },
    ]);
    expect(
      checkSchema({ type: 'object', properties: {}, required: ['missing'] }),
    ).toHaveLength(1);
  });

  it('rejects an enum whose values do not match the type', () => {
    expect(checkSchema({ type: 'integer', enum: ['1'] })).toHaveLength(1);
  });
});

describe('validateValue', () => {
  it('accepts valid params', () => {
    expect(
      validateValue(message, {
        channel: 'alerts',
        content: 'hi',
        labels: ['bug'],
        author: { login: 'x' },
      }),
    ).toEqual([]);
  });

  it('reports missing required fields and unknown fields with their path', () => {
    expect(
      validateValue(message, { channel: 'a', extra: 1 }, 'then.0.params'),
    ).toEqual([
      { path: 'then.0.params.content', message: 'is required' },
      { path: 'then.0.params.extra', message: 'unknown field' },
    ]);
  });

  it('reports wrong types inside arrays and nested objects', () => {
    expect(
      validateValue(message, {
        channel: 'a',
        content: 'b',
        count: 1.5,
        labels: ['ok', 3],
        author: {},
      }),
    ).toEqual([
      { path: 'count', message: 'expected integer' },
      { path: 'labels.1', message: 'expected string' },
      { path: 'author.login', message: 'is required' },
    ]);
  });

  it('enforces enum values', () => {
    expect(
      validateValue(message, {
        channel: 'a',
        content: 'b',
        priority: 'urgent',
      }),
    ).toEqual([{ path: 'priority', message: 'must be one of low, high' }]);
  });

  it('rejects a non-object root', () => {
    expect(validateValue(message, null, 'params')).toEqual([
      { path: 'params', message: 'expected object' },
    ]);
  });
});

describe('schemaAt', () => {
  it('finds declared paths, including array elements', () => {
    expect(schemaAt(message, ['author', 'login'])).toEqual({ type: 'string' });
    expect(schemaAt(message, ['labels', '0'])).toEqual({ type: 'string' });
  });

  it('returns undefined for undeclared paths', () => {
    expect(schemaAt(message, ['author', 'email'])).toBeUndefined();
    expect(schemaAt(message, ['labels', 'first'])).toBeUndefined();
    expect(schemaAt(message, ['channel', 'length'])).toBeUndefined();
    expect(schemaAt(message, ['toString'])).toBeUndefined();
  });
});
