ALTER TABLE "client_projects" ADD COLUMN "portfolio_id" uuid;--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "client_projects" ADD CONSTRAINT "client_projects_portfolio_id_portfolios_id_fk" FOREIGN KEY ("portfolio_id") REFERENCES "public"."portfolios"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
INSERT INTO "pillars" ("name") VALUES ('Pillar I'), ('Pillar II'), ('Pillar III') ON CONFLICT ("name") DO NOTHING;
--> statement-breakpoint
UPDATE "portfolios" SET "pillar_id" = (SELECT "id" FROM "pillars" WHERE "name" = 'Pillar I') WHERE "name" = 'Insights Hub';
--> statement-breakpoint
UPDATE "portfolios" SET "name" = 'Innovation Lab', "pillar_id" = (SELECT "id" FROM "pillars" WHERE "name" = 'Pillar II') WHERE "name" = 'Innovation Lab (Innovation Practice)';
--> statement-breakpoint
UPDATE "portfolios" SET "pillar_id" = (SELECT "id" FROM "pillars" WHERE "name" = 'Pillar III') WHERE "name" = 'Investment Catalyst';
