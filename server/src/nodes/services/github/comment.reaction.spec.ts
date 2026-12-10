import { checkSchema, validateValue } from '../../node-schema.js';
import { GithubCommentReaction } from './comment.reaction.js';
import type { GithubApi } from './github-api.js';

const context = { userId: 'u1' };

function reaction(result: unknown = { id: 99, html_url: 'https://x/c/99' }) {
  const post = vi.fn(async () => {
    if (result instanceof Error) throw result;
    return result;
  });
  return {
    reaction: new GithubCommentReaction({ post } as unknown as GithubApi),
    post,
  };
}

describe('github.comment', () => {
  it('declares valid schemas', () => {
    const node = reaction().reaction;
    expect(checkSchema(node.params, 'params')).toEqual([]);
    expect(checkSchema(node.output, 'output')).toEqual([]);
    expect(
      validateValue(
        node.params,
        { repo: 'o/r', issue_number: 3, body: 'hi' },
        'params',
      ),
    ).toEqual([]);
    expect(validateValue(node.params, { repo: 'o/r' }, 'params')).not.toEqual(
      [],
    );
  });

  it('posts the comment on the issue, as the user, and returns its id and url', async () => {
    const { reaction: node, post } = reaction();

    const output = await node.execute(
      { repo: 'T3a1/Area', issue_number: 12, body: 'Thanks' },
      context,
    );

    expect(post).toHaveBeenCalledWith(
      'u1',
      '/repos/T3a1/Area/issues/12/comments',
      { body: 'Thanks' },
    );
    expect(output).toEqual({ id: 99, url: 'https://x/c/99' });
    expect(validateValue(node.output, output, 'output')).toEqual([]);
  });

  it('accepts a number that arrives as text from a key path', async () => {
    const { reaction: node, post } = reaction();

    await node.execute(
      { repo: 'o/r', issue_number: '4' as unknown as number, body: 'x' },
      context,
    );

    expect(post).toHaveBeenCalledWith(
      'u1',
      '/repos/o/r/issues/4/comments',
      expect.anything(),
    );
  });

  it.each([
    [{ repo: 'nope', issue_number: 1, body: 'x' }, 'owner/name'],
    [{ repo: 'o/r', issue_number: 0, body: 'x' }, 'issue_number'],
    [{ repo: 'o/r', issue_number: 1.5, body: 'x' }, 'issue_number'],
    [{ repo: 'o/r', issue_number: 1, body: '  ' }, 'body'],
  ])('rejects %j before any call', async (params, message) => {
    const { reaction: node, post } = reaction();

    await expect(node.execute(params, context)).rejects.toThrow(message);
    expect(post).not.toHaveBeenCalled();
  });

  it('fails the step when GitHub refuses', async () => {
    const { reaction: node } = reaction(new Error('GitHub answered 404'));

    await expect(
      node.execute({ repo: 'o/r', issue_number: 1, body: 'x' }, context),
    ).rejects.toThrow('404');
  });
});
