import { MigrationInterface, QueryRunner } from 'typeorm';

export class RunNeedsReconnect1797160738667 implements MigrationInterface {
  name = 'RunNeedsReconnect1797160738667';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "runs" ADD "needs_reconnect" text`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "runs" DROP COLUMN "needs_reconnect"`);
  }
}
