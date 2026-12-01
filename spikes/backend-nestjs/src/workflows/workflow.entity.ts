import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';

type NodeRef = { service: string; type: string };

@Entity('workflows')
export class WorkflowEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar', length: 100 })
  name: string;

  @Column({ type: 'boolean', default: true })
  enabled: boolean;

  // Workflow definition kept as JSONB, as in ADR-0003.
  @Column({ type: 'jsonb' })
  trigger: NodeRef;

  @Column({ type: 'jsonb' })
  reactions: NodeRef[];
}
