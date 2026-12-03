CREATE TYPE "public"."dependency_risk" AS ENUM('low', 'medium', 'high');--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "consultant_dependencies" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"provider_consultant_id" uuid NOT NULL,
	"dependent_consultant_id" uuid NOT NULL,
	"output_id" uuid,
	"detail" text NOT NULL,
	"risk" "dependency_risk" DEFAULT 'medium' NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "consultant_dependencies" ADD CONSTRAINT "consultant_dependencies_provider_consultant_id_consultants_id_fk" FOREIGN KEY ("provider_consultant_id") REFERENCES "public"."consultants"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "consultant_dependencies" ADD CONSTRAINT "consultant_dependencies_dependent_consultant_id_consultants_id_fk" FOREIGN KEY ("dependent_consultant_id") REFERENCES "public"."consultants"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "consultant_dependencies" ADD CONSTRAINT "consultant_dependencies_output_id_outputs_id_fk" FOREIGN KEY ("output_id") REFERENCES "public"."outputs"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
