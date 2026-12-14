CREATE TABLE "captured_prompts" (
	"agent" text NOT NULL,
	"captured_at" timestamp with time zone DEFAULT now() NOT NULL,
	"id" text PRIMARY KEY NOT NULL,
	"learner_id" text NOT NULL,
	"removed_at" timestamp with time zone,
	"text" text,
	"text_hash" text NOT NULL,
	"written_at" timestamp with time zone NOT NULL,
	CONSTRAINT "captured_prompts_learner_agent_hash_unique" UNIQUE("learner_id","agent","text_hash"),
	CONSTRAINT "captured_prompts_agent_check" CHECK ("captured_prompts"."agent" in ('claude-code', 'codex')),
	CONSTRAINT "captured_prompts_text_check" CHECK (("captured_prompts"."removed_at" is null) = ("captured_prompts"."text" is not null))
);
--> statement-breakpoint
CREATE INDEX "captured_prompts_learner_written_at_idx" ON "captured_prompts" USING btree ("learner_id","written_at");