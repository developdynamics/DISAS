CREATE TABLE IF NOT EXISTS "monthly_output_activities" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"monthly_output_id" uuid NOT NULL,
	"week" integer NOT NULL,
	"name" text NOT NULL,
	"status" "output_status" DEFAULT 'not_started' NOT NULL,
	"assigned_consultant_id" uuid,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "monthly_outputs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"owner_consultant_id" uuid NOT NULL,
	"year" integer NOT NULL,
	"month" integer NOT NULL,
	"domain" "output_domain" NOT NULL,
	"portfolio_id" uuid,
	"client_project_id" uuid,
	"internal_function_id" uuid,
	"name" text NOT NULL,
	"status" "output_status" DEFAULT 'not_started' NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "isr_messages" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"ticket_id" uuid NOT NULL,
	"author_consultant_id" uuid NOT NULL,
	"body" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "leave_requests" ADD COLUMN "manager_recipient_id" uuid;--> statement-breakpoint
ALTER TABLE "leave_requests" ADD COLUMN "hr_recipient_id" uuid;--> statement-breakpoint
ALTER TABLE "consultant_dependencies" ADD COLUMN "monthly_output_id" uuid;--> statement-breakpoint
ALTER TABLE "consultant_dependencies" ADD COLUMN "monthly_output_activity_id" uuid;--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "monthly_output_activities" ADD CONSTRAINT "monthly_output_activities_monthly_output_id_monthly_outputs_id_fk" FOREIGN KEY ("monthly_output_id") REFERENCES "public"."monthly_outputs"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "monthly_output_activities" ADD CONSTRAINT "monthly_output_activities_assigned_consultant_id_consultants_id_fk" FOREIGN KEY ("assigned_consultant_id") REFERENCES "public"."consultants"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "monthly_outputs" ADD CONSTRAINT "monthly_outputs_owner_consultant_id_consultants_id_fk" FOREIGN KEY ("owner_consultant_id") REFERENCES "public"."consultants"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "monthly_outputs" ADD CONSTRAINT "monthly_outputs_portfolio_id_portfolios_id_fk" FOREIGN KEY ("portfolio_id") REFERENCES "public"."portfolios"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "monthly_outputs" ADD CONSTRAINT "monthly_outputs_client_project_id_client_projects_id_fk" FOREIGN KEY ("client_project_id") REFERENCES "public"."client_projects"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "monthly_outputs" ADD CONSTRAINT "monthly_outputs_internal_function_id_internal_functions_id_fk" FOREIGN KEY ("internal_function_id") REFERENCES "public"."internal_functions"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "isr_messages" ADD CONSTRAINT "isr_messages_ticket_id_isr_tickets_id_fk" FOREIGN KEY ("ticket_id") REFERENCES "public"."isr_tickets"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "isr_messages" ADD CONSTRAINT "isr_messages_author_consultant_id_consultants_id_fk" FOREIGN KEY ("author_consultant_id") REFERENCES "public"."consultants"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "monthly_outputs_owner_period_name_unique" ON "monthly_outputs" USING btree ("owner_consultant_id","year","month","name");--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "leave_requests" ADD CONSTRAINT "leave_requests_manager_recipient_id_consultants_id_fk" FOREIGN KEY ("manager_recipient_id") REFERENCES "public"."consultants"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "leave_requests" ADD CONSTRAINT "leave_requests_hr_recipient_id_consultants_id_fk" FOREIGN KEY ("hr_recipient_id") REFERENCES "public"."consultants"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "consultant_dependencies" ADD CONSTRAINT "consultant_dependencies_monthly_output_id_monthly_outputs_id_fk" FOREIGN KEY ("monthly_output_id") REFERENCES "public"."monthly_outputs"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "consultant_dependencies" ADD CONSTRAINT "consultant_dependencies_monthly_output_activity_id_monthly_output_activities_id_fk" FOREIGN KEY ("monthly_output_activity_id") REFERENCES "public"."monthly_output_activities"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
