import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CreateWorkflowDto, WorkflowDto } from './workflow.dto.js';
import { WorkflowEntity } from './workflow.entity.js';

@Injectable()
export class WorkflowsService {
  constructor(
    @InjectRepository(WorkflowEntity)
    private readonly repo: Repository<WorkflowEntity>,
  ) {}

  async create(input: CreateWorkflowDto): Promise<WorkflowDto> {
    const saved = await this.repo.save(
      this.repo.create({
        name: input.name,
        enabled: input.enabled ?? true,
        trigger: input.trigger,
        reactions: input.reactions,
      }),
    );
    return toDto(saved);
  }

  async findOne(id: string): Promise<WorkflowDto | undefined> {
    const row = await this.repo.findOneBy({ id });
    return row ? toDto(row) : undefined;
  }
}

function toDto(e: WorkflowEntity): WorkflowDto {
  return {
    id: e.id,
    name: e.name,
    enabled: e.enabled,
    trigger: e.trigger,
    reactions: e.reactions,
  };
}
