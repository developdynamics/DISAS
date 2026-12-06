ALTER TABLE "operational_requests" ADD COLUMN "budget_currency" text DEFAULT 'KES' NOT NULL;--> statement-breakpoint
ALTER TABLE "operational_requests" ADD COLUMN "time_frame_start" timestamp;--> statement-breakpoint
ALTER TABLE "operational_requests" ADD COLUMN "time_frame_end" timestamp;--> statement-breakpoint
ALTER TABLE "operational_requests" ADD COLUMN "location" text;--> statement-breakpoint
ALTER TABLE "operational_requests" ADD COLUMN "budget_notes" text;