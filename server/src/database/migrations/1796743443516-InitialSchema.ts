import { MigrationInterface, QueryRunner } from 'typeorm';

export class InitialSchema1796743443516 implements MigrationInterface {
  name = 'InitialSchema1796743443516';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "users" ("id" uuid NOT NULL DEFAULT uuidv7(), "email" text NOT NULL, "password_hash" text, "email_verified_at" TIMESTAMP WITH TIME ZONE, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "users_email_key" UNIQUE ("email"), CONSTRAINT "users_email_lower_check" CHECK ("email" = lower("email")), CONSTRAINT "users_pkey" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "workflows" ("id" uuid NOT NULL DEFAULT uuidv7(), "user_id" uuid NOT NULL, "name" text NOT NULL, "enabled" boolean NOT NULL DEFAULT true, "definition" jsonb NOT NULL, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "workflows_pkey" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "workflows_user_id_idx" ON "workflows"  ("user_id") `,
    );
    await queryRunner.query(
      `CREATE TABLE "hooks" ("id" uuid NOT NULL DEFAULT uuidv7(), "workflow_id" uuid NOT NULL, "cursor" jsonb, "next_poll_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "lease_until" TIMESTAMP WITH TIME ZONE, "last_polled_at" TIMESTAMP WITH TIME ZONE, "last_error" text, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "REL_e9d7f5881321a7c99b20765654" UNIQUE ("workflow_id"), CONSTRAINT "hooks_pkey" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "hooks_next_poll_at_idx" ON "hooks"  ("next_poll_at") `,
    );
    await queryRunner.query(
      `CREATE TABLE "events" ("id" uuid NOT NULL DEFAULT uuidv7(), "hook_id" uuid NOT NULL, "external_event_id" text NOT NULL, "payload" jsonb NOT NULL, "status" text NOT NULL DEFAULT 'pending', "attempts" integer NOT NULL DEFAULT '0', "next_attempt_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "lease_until" TIMESTAMP WITH TIME ZONE, "last_error" text, "received_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "events_hook_id_external_event_id_key" UNIQUE ("hook_id", "external_event_id"), CONSTRAINT "events_attempts_check" CHECK ("attempts" >= 0), CONSTRAINT "events_status_check" CHECK ("status" IN ('pending', 'processing', 'done', 'failed')), CONSTRAINT "events_pkey" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "events_status_next_attempt_at_idx" ON "events"  ("status", "next_attempt_at") `,
    );
    await queryRunner.query(
      `CREATE TABLE "identities" ("id" uuid NOT NULL DEFAULT uuidv7(), "user_id" uuid NOT NULL, "provider" text NOT NULL, "provider_user_id" text NOT NULL, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "identities_provider_provider_user_id_key" UNIQUE ("provider", "provider_user_id"), CONSTRAINT "identities_pkey" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "identities_user_id_idx" ON "identities"  ("user_id") `,
    );
    await queryRunner.query(
      `CREATE TABLE "runs" ("id" uuid NOT NULL DEFAULT uuidv7(), "workflow_id" uuid NOT NULL, "event_id" uuid, "status" text NOT NULL DEFAULT 'running', "branch" text, "steps" jsonb NOT NULL DEFAULT '[]', "error" text, "started_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "finished_at" TIMESTAMP WITH TIME ZONE, CONSTRAINT "REL_9100300331ab94302ee0e4e00c" UNIQUE ("event_id"), CONSTRAINT "runs_branch_check" CHECK ("branch" IN ('then', 'else')), CONSTRAINT "runs_status_check" CHECK ("status" IN ('running', 'succeeded', 'failed')), CONSTRAINT "runs_pkey" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "runs_workflow_id_started_at_idx" ON "runs"  ("workflow_id", "started_at") `,
    );
    await queryRunner.query(
      `CREATE TABLE "subscriptions" ("id" uuid NOT NULL DEFAULT uuidv7(), "user_id" uuid NOT NULL, "service" text NOT NULL, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "subscriptions_user_id_service_key" UNIQUE ("user_id", "service"), CONSTRAINT "subscriptions_pkey" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "tokens" ("id" uuid NOT NULL DEFAULT uuidv7(), "subscription_id" uuid NOT NULL, "access_token_ciphertext" text NOT NULL, "refresh_token_ciphertext" text, "expires_at" TIMESTAMP WITH TIME ZONE, "scopes" text array NOT NULL DEFAULT '{}', "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "REL_7fbd2ed09eb44a9e110debe27c" UNIQUE ("subscription_id"), CONSTRAINT "tokens_pkey" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `ALTER TABLE "workflows" ADD CONSTRAINT "workflows_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "hooks" ADD CONSTRAINT "hooks_workflow_id_fkey" FOREIGN KEY ("workflow_id") REFERENCES "workflows"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "events" ADD CONSTRAINT "events_hook_id_fkey" FOREIGN KEY ("hook_id") REFERENCES "hooks"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "identities" ADD CONSTRAINT "identities_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "runs" ADD CONSTRAINT "runs_workflow_id_fkey" FOREIGN KEY ("workflow_id") REFERENCES "workflows"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "runs" ADD CONSTRAINT "runs_event_id_fkey" FOREIGN KEY ("event_id") REFERENCES "events"("id") ON DELETE SET NULL ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "subscriptions" ADD CONSTRAINT "subscriptions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "tokens" ADD CONSTRAINT "tokens_subscription_id_fkey" FOREIGN KEY ("subscription_id") REFERENCES "subscriptions"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "tokens" DROP CONSTRAINT "tokens_subscription_id_fkey"`,
    );
    await queryRunner.query(
      `ALTER TABLE "subscriptions" DROP CONSTRAINT "subscriptions_user_id_fkey"`,
    );
    await queryRunner.query(
      `ALTER TABLE "runs" DROP CONSTRAINT "runs_event_id_fkey"`,
    );
    await queryRunner.query(
      `ALTER TABLE "runs" DROP CONSTRAINT "runs_workflow_id_fkey"`,
    );
    await queryRunner.query(
      `ALTER TABLE "identities" DROP CONSTRAINT "identities_user_id_fkey"`,
    );
    await queryRunner.query(
      `ALTER TABLE "events" DROP CONSTRAINT "events_hook_id_fkey"`,
    );
    await queryRunner.query(
      `ALTER TABLE "hooks" DROP CONSTRAINT "hooks_workflow_id_fkey"`,
    );
    await queryRunner.query(
      `ALTER TABLE "workflows" DROP CONSTRAINT "workflows_user_id_fkey"`,
    );
    await queryRunner.query(`DROP TABLE "tokens"`);
    await queryRunner.query(`DROP TABLE "subscriptions"`);
    await queryRunner.query(
      `DROP INDEX "public"."runs_workflow_id_started_at_idx"`,
    );
    await queryRunner.query(`DROP TABLE "runs"`);
    await queryRunner.query(`DROP INDEX "public"."identities_user_id_idx"`);
    await queryRunner.query(`DROP TABLE "identities"`);
    await queryRunner.query(
      `DROP INDEX "public"."events_status_next_attempt_at_idx"`,
    );
    await queryRunner.query(`DROP TABLE "events"`);
    await queryRunner.query(`DROP INDEX "public"."hooks_next_poll_at_idx"`);
    await queryRunner.query(`DROP TABLE "hooks"`);
    await queryRunner.query(`DROP INDEX "public"."workflows_user_id_idx"`);
    await queryRunner.query(`DROP TABLE "workflows"`);
    await queryRunner.query(`DROP TABLE "users"`);
  }
}
