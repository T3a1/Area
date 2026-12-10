import { checkSchema, validateValue } from '../../node-schema.js';
import { GithubApi } from './github-api.js';
import { GithubNewIssueAction } from './new-issue.action.js';

const context = { userId: 'u1' };

function issue(number: number, extra: Record<string, unknown> = {}) {
  return {
    id: number * 1000,
    number,
    title: `Issue ${number}`,
    body: `Body ${number}`,
    html_url: `https://github.com/o/r/issues/${number}`,
    user: { login: 'octocat' },
    ...extra,
  };
}

function action(response: unknown[] | Error) {
  const get = vi.fn(async () => {
    if (response instanceof Error) throw response;
    return response;
  });
  return {
    action: new GithubNewIssueAction({ get } as unknown as GithubApi),
    get,
  };
}

describe('github.new_issue', () => {
  it('declares valid schemas', () => {
    const node = action([]).action;
    expect(checkSchema(node.params, 'params')).toEqual([]);
    expect(checkSchema(node.output, 'output')).toEqual([]);
    expect(validateValue(node.params, { repo: 'o/r' }, 'params')).toEqual([]);
    expect(validateValue(node.params, {}, 'params')).not.toEqual([]);
  });

  it('returns no event on the first poll, only the starting cursor', async () => {
    const { action: node } = action([issue(7), issue(6)]);

    await expect(node.poll({ repo: 'o/r' }, null, context)).resolves.toEqual({
      events: [],
      cursor: { lastNumber: 7 },
    });
  });

  it('returns the issues newer than the cursor, oldest first', async () => {
    const { action: node } = action([issue(9), issue(8), issue(7)]);

    const result = await node.poll({ repo: 'o/r' }, { lastNumber: 7 }, context);

    expect(result.events.map((e) => e.payload.number)).toEqual([8, 9]);
    expect(result.events[0]).toEqual({
      externalId: '8000',
      payload: {
        repo: 'o/r',
        number: 8,
        title: 'Issue 8',
        body: 'Body 8',
        url: 'https://github.com/o/r/issues/8',
        author: 'octocat',
      },
    });
    expect(result.cursor).toEqual({ lastNumber: 9 });
  });

  it('matches its output schema', async () => {
    const { action: node } = action([issue(2)]);

    const result = await node.poll({ repo: 'o/r' }, { lastNumber: 1 }, context);

    expect(
      validateValue(node.output, result.events[0].payload, 'output'),
    ).toEqual([]);
  });

  it('ignores pull requests, which GitHub lists as issues', async () => {
    const { action: node } = action([
      issue(5, { pull_request: { url: 'x' } }),
      issue(4),
    ]);

    const result = await node.poll({ repo: 'o/r' }, { lastNumber: 3 }, context);

    expect(result.events.map((e) => e.payload.number)).toEqual([4]);
  });

  it('keeps the cursor and returns nothing when there is no new issue', async () => {
    const { action: node } = action([issue(3)]);

    await expect(
      node.poll({ repo: 'o/r' }, { lastNumber: 3 }, context),
    ).resolves.toEqual({ events: [], cursor: { lastNumber: 3 } });
  });

  it('handles an empty body and a deleted author', async () => {
    const { action: node } = action([issue(2, { body: null, user: null })]);

    const result = await node.poll({ repo: 'o/r' }, { lastNumber: 1 }, context);

    expect(result.events[0].payload).toMatchObject({ body: '', author: '' });
  });

  it('asks GitHub for the repository of the params, as the user', async () => {
    const { action: node, get } = action([]);

    await node.poll({ repo: 'T3a1/Area' }, null, context);

    expect(get).toHaveBeenCalledWith(
      'u1',
      '/repos/T3a1/Area/issues',
      expect.objectContaining({ state: 'all', sort: 'created' }),
    );
  });

  it('rejects a repository that is not owner/name before any call', async () => {
    const { action: node, get } = action([]);

    await expect(node.poll({ repo: '../user' }, null, context)).rejects.toThrow(
      'owner/name',
    );
    expect(get).not.toHaveBeenCalled();
  });

  it('lets a GitHub failure through, so the scheduler keeps the cursor', async () => {
    const { action: node } = action(new Error('GitHub answered 500'));

    await expect(
      node.poll({ repo: 'o/r' }, { lastNumber: 1 }, context),
    ).rejects.toThrow('500');
  });
});
