import { nodeCursor, storedCursor } from './hook-cursor.js';

const TRIGGER = {
  service: 'github',
  action: 'new_issue',
  params: { repo: 'T3a1/Area', labels: ['bug'] },
};

describe('hook cursor', () => {
  it('starts from null when nothing is stored', () => {
    expect(nodeCursor(null, TRIGGER)).toBeNull();
  });

  it('gives back the state saved for the same trigger', () => {
    const stored = storedCursor(TRIGGER, { lastId: 42 });

    expect(nodeCursor({ ...stored }, TRIGGER)).toEqual({ lastId: 42 });
  });

  it('ignores the key order jsonb gives back', () => {
    const stored = {
      state: { lastId: 42 },
      trigger: {
        params: { labels: ['bug'], repo: 'T3a1/Area' },
        action: 'new_issue',
        service: 'github',
      },
    };

    expect(nodeCursor(stored, TRIGGER)).toEqual({ lastId: 42 });
  });

  it.each([
    ['service', { ...TRIGGER, service: 'gitlab' }],
    ['action', { ...TRIGGER, action: 'new_pr' }],
    ['params', { ...TRIGGER, params: { repo: 'other/repo', labels: ['bug'] } }],
  ])('starts again from null when the %s changed', (_, trigger) => {
    const stored = storedCursor(TRIGGER, { lastId: 42 });

    expect(nodeCursor({ ...stored }, trigger)).toBeNull();
  });

  it('starts from null on a cursor in an unknown shape', () => {
    expect(nodeCursor({ lastId: 42 }, TRIGGER)).toBeNull();
  });

  it('keeps only service, action and params of the trigger', () => {
    const withId = { id: 'trigger', ...TRIGGER };

    expect(storedCursor(withId, null)).toEqual({
      trigger: TRIGGER,
      state: null,
    });
  });
});
