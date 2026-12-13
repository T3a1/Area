import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import type { Repository } from 'typeorm';
import {
  Run,
  type RunBranch,
  type RunStatus,
  Workflow,
} from '../database/entities/index.js';
import type { StepRecord } from '../engine/run-step.js';
import {
  RUNS_PAGE_DEFAULT,
  type RunPageDto,
  RunStepDto,
} from './dto/run.dto.js';
import type {
  ReactionStepDto,
  WorkflowDefinitionDto,
} from './dto/workflow-definition.dto.js';
import type {
  CreateWorkflowDto,
  LastRun,
  UpdateWorkflowDto,
} from './dto/workflow.dto.js';
import { invalidWorkflow } from './dto/workflow-error.dto.js';
import { WorkflowValidator } from './workflow-validator.js';

/**
 * Workflow storage. Every query is filtered by the owner: a workflow of
 * another user is reported as not found, so ids cannot be probed.
 */
@Injectable()
export class WorkflowsService {
  constructor(
    @InjectRepository(Workflow)
    private readonly workflows: Repository<Workflow>,
    @InjectRepository(Run)
    private readonly runs: Repository<Run>,
    private readonly validator: WorkflowValidator,
  ) {}

  list(userId: string): Promise<Workflow[]> {
    return this.workflows.find({
      where: { userId },
      order: { createdAt: 'ASC', id: 'ASC' },
    });
  }

  /**
   * The latest run of each workflow, in one query: for each id, a backward
   * scan of `runs (workflow_id, started_at)` that stops at the first row.
   * Callers pass ids they already checked belong to the user. A workflow
   * that never ran has no entry.
   */
  async lastRuns(workflowIds: string[]): Promise<Map<string, LastRun>> {
    if (workflowIds.length === 0) return new Map();
    const rows: LastRunRow[] = await this.runs.query(LAST_RUNS_SQL, [
      workflowIds,
    ]);
    return new Map(
      rows.map((r) => [
        r.workflow_id,
        {
          status: r.status,
          startedAt: r.started_at,
          finishedAt: r.finished_at,
          needsReconnect: r.needs_reconnect,
        },
      ]),
    );
  }

  /**
   * One page of the run history of a workflow of this user, newest first.
   * Pages are cut on `(started_at, id)`, so two runs started at the same
   * instant are neither skipped nor repeated. An unknown `before` gives an
   * empty page.
   */
  async listRuns(
    userId: string,
    id: string,
    { limit = RUNS_PAGE_DEFAULT, before }: { limit?: number; before?: string },
  ): Promise<RunPageDto> {
    await this.get(userId, id);
    const rows: RunRow[] = await this.runs.query(RUNS_PAGE_SQL, [
      id,
      before ?? null,
      limit + 1,
    ]);
    const page = rows.slice(0, limit);
    return {
      runs: page.map((r) => ({
        id: r.id,
        status: r.status,
        branch: r.branch,
        startedAt: r.started_at,
        finishedAt: r.finished_at,
        error: r.error,
        steps: (r.steps ?? []).map((s) => RunStepDto.from(s)),
      })),
      nextBefore: rows.length > limit ? page[page.length - 1].id : null,
    };
  }

  async get(userId: string, id: string): Promise<Workflow> {
    const workflow = await this.workflows.findOneBy({ id, userId });
    if (!workflow) throw new NotFoundException(`Workflow ${id} not found`);
    return workflow;
  }

  create(userId: string, input: CreateWorkflowDto): Promise<Workflow> {
    this.assertValid(input.definition);
    return this.workflows.save(
      this.workflows.create({
        userId,
        name: input.name,
        enabled: input.enabled ?? true,
        definition: toStored(input.definition),
      }),
    );
  }

  async update(
    userId: string,
    id: string,
    input: UpdateWorkflowDto,
  ): Promise<Workflow> {
    if (input.definition !== undefined) this.assertValid(input.definition);
    const workflow = await this.get(userId, id);
    if (input.name !== undefined) workflow.name = input.name;
    if (input.definition !== undefined) {
      workflow.definition = toStored(input.definition);
    }
    return this.workflows.save(workflow);
  }

  async setEnabled(
    userId: string,
    id: string,
    enabled: boolean,
  ): Promise<Workflow> {
    const workflow = await this.get(userId, id);
    workflow.enabled = enabled;
    return this.workflows.save(workflow);
  }

  /** Save-time validation (M10b): `400` with the path of every error. */
  private assertValid(definition: WorkflowDefinitionDto): void {
    const errors = this.validator.validate(definition);
    if (errors.length > 0) {
      throw invalidWorkflow(
        errors.map((e) => ({ ...e, path: `definition.${e.path}` })),
      );
    }
  }

  async remove(userId: string, id: string): Promise<void> {
    const result = await this.workflows.delete({ id, userId });
    if (!result.affected) {
      throw new NotFoundException(`Workflow ${id} not found`);
    }
  }
}

interface LastRunRow {
  workflow_id: string;
  status: RunStatus;
  started_at: Date;
  finished_at: Date | null;
  needs_reconnect: string | null;
}

export const LAST_RUNS_SQL = `
  SELECT w.id AS workflow_id, r.status, r.started_at, r.finished_at,
    r.needs_reconnect
  FROM unnest($1::uuid[]) AS w(id)
  CROSS JOIN LATERAL (
    SELECT status, started_at, finished_at, needs_reconnect
    FROM runs
    WHERE workflow_id = w.id
    ORDER BY started_at DESC
    LIMIT 1
  ) r`;

interface RunRow {
  id: string;
  status: RunStatus;
  branch: RunBranch | null;
  steps: StepRecord[] | null;
  error: string | null;
  started_at: Date;
  finished_at: Date | null;
}

/** $1 workflow id, $2 cursor run id or null, $3 page size + 1. */
export const RUNS_PAGE_SQL = `
  SELECT id, status, branch, steps, error, started_at, finished_at
  FROM runs
  WHERE workflow_id = $1
    AND ($2::uuid IS NULL OR (started_at, id) < (
      SELECT started_at, id FROM runs WHERE id = $2 AND workflow_id = $1
    ))
  ORDER BY started_at DESC, id DESC
  LIMIT $3`;

/** Stores the definition as plain JSON, with `condition` and `else` explicit. */
function toStored(definition: WorkflowDefinitionDto): Record<string, unknown> {
  const { id, service, action, params } = definition.trigger;
  const step = ({ id, service, reaction, params }: ReactionStepDto) => ({
    id,
    service,
    reaction,
    params,
  });
  return {
    version: definition.version,
    trigger: { id, service, action, params },
    condition: definition.condition ?? null,
    // oxlint-disable-next-line unicorn/no-thenable -- ADR-0008 field name, an array
    then: definition.then.map(step),
    else: (definition.else ?? []).map(step),
  };
}
