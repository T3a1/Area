import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import type { Repository } from 'typeorm';
import { Run, Workflow, type RunBranch } from '../database/entities/index.js';
import { NodeRegistry } from '../nodes/node-registry.service.js';
import type { NodeContext } from '../nodes/node.types.js';
import type {
  StepDefinition,
  WorkflowDefinition,
} from '../workflows/workflow-validator.js';
import type { StepRecord } from './run-step.js';

/** The event that starts a run. */
export interface TriggerEvent {
  /** Row of the `events` table, if the event was stored by a hook. */
  eventId?: string | null;
  /** The trigger output, read by `{{ trigger.… }}`. */
  payload: Record<string, unknown>;
}

/** Outputs of the nodes run so far, by id (`trigger`, then step ids). */
type Outputs = Record<string, unknown>;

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
    const outputs: Outputs = { trigger: trigger.payload };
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
      const params = this.resolveParams(step.params, outputs);
      record.output = (await node.execute(params, context)) ?? null;
    } catch (error) {
      record.status = 'failed';
      record.error = errorMessage(error);
    }
    record.finishedAt = new Date().toISOString();
    return record;
  }

  /**
   * Branch taken after the condition. Always `then` for now: the condition
   * evaluator comes with M11b (#70).
   */
  private chooseBranch(
    _definition: WorkflowDefinition,
    _outputs: Outputs,
  ): RunBranch {
    return 'then';
  }

  /**
   * Params with their `{{ … }}` key paths replaced by values from `outputs`.
   * Returned as they are for now: substitution comes with M11b (#70).
   */
  private resolveParams(
    params: Record<string, unknown>,
    _outputs: Outputs,
  ): Record<string, unknown> {
    return params;
  }
}
