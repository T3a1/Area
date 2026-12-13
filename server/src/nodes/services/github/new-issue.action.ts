import { Injectable } from '@nestjs/common';
import type { ObjectSchema } from '../../node-schema.js';
import type { ActionNode, NodeContext, PollResult } from '../../node.types.js';
import { GithubApi, assertRepo } from './github-api.js';
import { GITHUB } from './github.info.js';

interface NewIssueParams {
  repo: string;
}

interface NewIssueOutput {
  repo: string;
  number: number;
  title: string;
  body: string;
  url: string;
  author: string;
}

interface GithubIssue {
  id: number;
  number: number;
  title: string;
  body: string | null;
  html_url: string;
  user: { login: string } | null;
  pull_request?: unknown;
}

interface NewIssueCursor extends Record<string, unknown> {
  lastNumber: number;
}

function readCursor(cursor: Record<string, unknown> | null): number | null {
  const value = cursor?.lastNumber;
  return typeof value === 'number' ? value : null;
}

@Injectable()
export class GithubNewIssueAction implements ActionNode<
  NewIssueParams,
  NewIssueOutput
> {
  readonly kind = 'action';
  readonly service: string = GITHUB.name;
  readonly serviceInfo = GITHUB;
  readonly name: string = 'new_issue';
  readonly displayName = 'New issue';
  readonly description = 'A new issue is opened in a repository.';

  readonly params: ObjectSchema = {
    type: 'object',
    required: ['repo'],
    properties: {
      repo: {
        type: 'string',
        description: 'Repository to watch, as "owner/name"',
      },
    },
  };

  readonly output: ObjectSchema = {
    type: 'object',
    properties: {
      repo: { type: 'string', description: 'Repository, as "owner/name"' },
      number: { type: 'integer', description: 'Issue number' },
      title: { type: 'string', description: 'Issue title' },
      body: { type: 'string', description: 'Issue description' },
      url: { type: 'string', format: 'uri', description: 'Issue page' },
      author: { type: 'string', description: 'Login of the author' },
    },
  };

  constructor(private readonly github: GithubApi) {}

  async poll(
    params: NewIssueParams,
    cursor: Record<string, unknown> | null,
    context: NodeContext,
  ): Promise<PollResult<NewIssueOutput>> {
    const repo = assertRepo(params.repo);
    const issues = (
      await this.github.get<GithubIssue[]>(
        context.userId,
        `/repos/${repo}/issues`,
        {
          state: 'all',
          sort: 'created',
          direction: 'desc',
          per_page: '50',
        },
      )
    ).filter((issue) => issue.pull_request === undefined);

    const previous = readCursor(cursor);
    const newest = Math.max(previous ?? 0, ...issues.map((i) => i.number));
    const next: NewIssueCursor = { lastNumber: newest };
    if (previous === null) {
      return { events: [], cursor: next };
    }

    const events = issues
      .filter((issue) => issue.number > previous)
      .sort((a, b) => a.number - b.number)
      .map((issue) => ({
        externalId: String(issue.id),
        payload: {
          repo,
          number: issue.number,
          title: issue.title,
          body: issue.body ?? '',
          url: issue.html_url,
          author: issue.user?.login ?? '',
        },
      }));
    return { events, cursor: next };
  }
}
