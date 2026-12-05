CREATE TABLE "evidence_sources" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"check_id" uuid NOT NULL,
	"title" text NOT NULL,
	"url" text NOT NULL,
	"extract" text NOT NULL,
	"position" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "fact_checks" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"claim" text NOT NULL,
	"normalized_claim" text NOT NULL,
	"verdict" text NOT NULL,
	"summary" text NOT NULL,
	"reasoning" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"ai_used" boolean DEFAULT false NOT NULL,
	"model" text,
	"pipeline_version" integer DEFAULT 1 NOT NULL,
	"source_hash" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "feedback" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"check_id" uuid NOT NULL,
	"rating" text NOT NULL,
	"comment" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "rate_limits" (
	"key" text PRIMARY KEY NOT NULL,
	"count" integer DEFAULT 0 NOT NULL,
	"reset_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "shared_imports" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"kind" text NOT NULL,
	"mime_type" text,
	"data" text,
	"text" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "evidence_sources" ADD CONSTRAINT "evidence_sources_check_id_fact_checks_id_fk" FOREIGN KEY ("check_id") REFERENCES "public"."fact_checks"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "feedback" ADD CONSTRAINT "feedback_check_id_fact_checks_id_fk" FOREIGN KEY ("check_id") REFERENCES "public"."fact_checks"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "evidence_sources_check_id_idx" ON "evidence_sources" USING btree ("check_id");--> statement-breakpoint
CREATE INDEX "evidence_sources_check_position_idx" ON "evidence_sources" USING btree ("check_id","position");--> statement-breakpoint
CREATE INDEX "fact_checks_created_at_idx" ON "fact_checks" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX "fact_checks_source_hash_idx" ON "fact_checks" USING btree ("source_hash");--> statement-breakpoint
CREATE UNIQUE INDEX "fact_checks_normalized_claim_unique" ON "fact_checks" USING btree ("normalized_claim");--> statement-breakpoint
CREATE INDEX "feedback_check_id_idx" ON "feedback" USING btree ("check_id");--> statement-breakpoint
CREATE INDEX "rate_limits_reset_at_idx" ON "rate_limits" USING btree ("reset_at");--> statement-breakpoint
CREATE INDEX "shared_imports_created_at_idx" ON "shared_imports" USING btree ("created_at");