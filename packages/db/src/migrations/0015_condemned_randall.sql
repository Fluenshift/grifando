CREATE TABLE "articles" (
	"author" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"density" jsonb,
	"excerpt" text NOT NULL,
	"excerpt_hash" text NOT NULL,
	"exercises" jsonb,
	"exercises_model" text,
	"id" text PRIMARY KEY NOT NULL,
	"licence_name" text NOT NULL,
	"licence_url" text NOT NULL,
	"source" text NOT NULL,
	"tags" jsonb NOT NULL,
	"title" text NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"url" text NOT NULL,
	CONSTRAINT "articles_source_check" CHECK ("articles"."source" in ('wikipedia', 'arxiv')),
	CONSTRAINT "articles_excerpt_length_check" CHECK (char_length("articles"."excerpt") between 1 and 1200),
	CONSTRAINT "articles_exercises_together_check" CHECK (("articles"."exercises" is null) = ("articles"."density" is null) and ("articles"."exercises" is null) = ("articles"."exercises_model" is null))
);
--> statement-breakpoint
ALTER TABLE "exercises" ADD COLUMN "article_id" text;--> statement-breakpoint
ALTER TABLE "exercises" ADD COLUMN "article_position" integer;--> statement-breakpoint
ALTER TABLE "exercises" ADD CONSTRAINT "exercises_article_fk" FOREIGN KEY ("article_id") REFERENCES "public"."articles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "exercises" ADD CONSTRAINT "exercises_learner_article_position_unique" UNIQUE("learner_id","article_id","article_position");--> statement-breakpoint
ALTER TABLE "exercises" ADD CONSTRAINT "exercises_article_position_check" CHECK (("exercises"."article_id" is null) = ("exercises"."article_position" is null));