import { Injectable } from '@nestjs/common';
import type { ObjectSchema } from '../../node-schema.js';
import type { NodeContext, ReactionNode } from '../../node.types.js';
import { GithubApi, GithubApiError, assertRepo } from './github-api.js';
import { GITHUB } from './github.info.js';

interface CommentParams {
  repo: string;
  issue_number: number;
  body: string;
}

interface CommentOutput {
  id: number;
  url: string;
}

interface GithubComment {
  id: number;
  html_url: string;
}

@Injectable()
export class GithubCommentReaction implements ReactionNode<
  CommentParams,
  CommentOutput
> {
  readonly kind = 'reaction';
  readonly service: string = GITHUB.name;
  readonly serviceInfo = GITHUB;
  readonly name: string = 'comment';
  readonly displayName = 'Comment';
  readonly description = 'Comments on an issue or a pull request.';

  readonly params: ObjectSchema = {
    type: 'object',
    required: ['repo', 'issue_number', 'body'],
    properties: {
      repo: { type: 'string', description: 'Repository, as "owner/name"' },
      issue_number: {
        type: 'integer',
        description: 'Number of the issue or pull request',
      },
      body: { type: 'string', description: 'Text of the comment' },
    },
  };

  readonly output: ObjectSchema = {
    type: 'object',
    properties: {
      id: { type: 'integer', description: 'Comment id' },
      url: { type: 'string', format: 'uri', description: 'Comment page' },
    },
  };

  constructor(private readonly github: GithubApi) {}

  async execute(
    params: CommentParams,
    context: NodeContext,
  ): Promise<CommentOutput> {
    const repo = assertRepo(params.repo);
    const number = Number(params.issue_number);
    if (!Number.isInteger(number) || number < 1) {
      throw new GithubApiError(400, 'issue_number must be a positive integer');
    }
    if (typeof params.body !== 'string' || params.body.trim() === '') {
      throw new GithubApiError(400, 'body must not be empty');
    }

    const comment = await this.github.post<GithubComment>(
      context.userId,
      `/repos/${repo}/issues/${number}/comments`,
      { body: params.body },
    );
    return { id: comment.id, url: comment.html_url };
  }
}
