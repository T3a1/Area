import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import type { Repository } from 'typeorm';
import { Run, Workflow, type RunBranch } from '../database/entities/index.js';
import { NodeRegistry } from '../nodes/node-registry.service.js';
import {
  ReconnectRequiredError,
  type NodeContext,
} from '../nodes/node.types.js';
import type {
  StepDefinition,
  WorkflowDefinition,
} from '../workflows/workflow-validator.js';
import { evaluateCondition, type Condition } from './condition.js';
import { resolveParams, type Outputs } from './key-path-resolver.js';
import type { StepRecord } from './run-step.js';

/** The event that starts a run. */
export interface TriggerEvent {
  /** Row of the `events` table, if the event was stored by a hook. */
  eventId?: string | null;
  /** The trigger output, read by `{{ trigger.… }}`. */
  payload: Record<string, unknown>;
}

function errorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  return typeof error === 'string' ? error : JSON.stringify(error);
}

function skipped(step: StepDefinition): StepRecord {
  return {
    id: step.id,
    service: step.service,
    reaction: step.reaction,
    status: 'skipped',
    startedAt: null,
    finishedAt: null,
  };
}

/**
 * The workflow engine (ADR-0008, M11): one trigger event creates one run,
 * whose steps run one after another and stop at the first failure. Every
 * run and step is recorded in `runs`.
 *
 * It runs any workflow it is given: choosing which workflows an event
 * triggers (enabled, matching hook) is the hook scheduler's job (M12).
 */
@Injectable()
export class WorkflowEngine {
  constructor(
    @InjectRepository(Workflow)
    private readonly workflows: Repository<Workflow>,
    @InjectRepository(Run)
    private readonly runs: Repository<Run>,
    private readonly registry: NodeRegistry,
  ) {}

  /** Runs a workflow for one trigger event and returns the finished run. */
  async run(workflowId: string, trigger: TriggerEvent): Promise<Run> {
    // The definition as it is when the run starts (ADR-0008).
    const workflow = await this.workflows.findOneBy({ id: workflowId });
    if (!workflow) {
      throw new NotFoundException(`Workflow ${workflowId} not found`);
    }
    const definition = workflow.definition as unknown as WorkflowDefinition;
    const outputs: Record<string, unknown> = { trigger: trigger.payload };
    const branch = this.chooseBranch(definition, outputs);
    const steps = definition[branch] ?? [];
    const context: NodeContext = { userId: workflow.userId };

    const run = await this.runs.save(
      this.runs.create({
        workflowId: workflow.id,
        eventId: trigger.eventId ?? null,
        status: 'running',
        branch,
        steps: [],
        needsReconnect: null,
      }),
    );

    const records: StepRecord[] = [];
    let failure: string | null = null;
    for (const step of steps) {
      if (failure !== null) {
        records.push(skipped(step));
        continue;
      }
      const record = await this.runStep(step, outputs, context);
      records.push(record);
      if (record.status === 'failed') {
        failure = `Step ${step.id} failed: ${record.error}`;
        run.needsReconnect = record.needsReconnect ?? null;
      } else {
        outputs[step.id] = record.output;
        // Saved after each step so a long run shows its progress.
        run.steps = [...records];
        await this.runs.save(run);
      }
    }

    run.steps = records;
    run.status = failure === null ? 'succeeded' : 'failed';
    run.error = failure;
    run.finishedAt = new Date();
    return this.runs.save(run);
  }

  private async runStep(
    step: StepDefinition,
    outputs: Outputs,
    context: NodeContext,
  ): Promise<StepRecord> {
    const record: StepRecord = {
      id: step.id,
      service: step.service,
      reaction: step.reaction,
      status: 'succeeded',
      startedAt: new Date().toISOString(),
      finishedAt: null,
    };
    try {
      // The registry may have changed since the workflow was saved.
      const node = this.registry.getReaction(step.service, step.reaction);
      if (!node) {
        throw new Error(`Unknown reaction ${step.service}.${step.reaction}`);
      }
      // A key path that reads nothing fails the step (ADR-0008).
      const params = resolveParams(step.params, outputs);
      record.output = (await node.execute(params, context)) ?? null;
    } catch (error) {
      record.status = 'failed';
      record.error = errorMessage(error);
      if (error instanceof ReconnectRequiredError) {
        record.needsReconnect = error.service;
      }
    }
    record.finishedAt = new Date().toISOString();
    return record;
  }

  /** `then` if there is no condition or it holds, `else` otherwise. */
  private chooseBranch(
    definition: WorkflowDefinition,
    outputs: Outputs,
  ): RunBranch {
    const condition = (definition.condition ?? null) as Condition;
    return evaluateCondition(condition, outputs) ? 'then' : 'else';
  }
}
