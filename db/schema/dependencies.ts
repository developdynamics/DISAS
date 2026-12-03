import { pgEnum, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { consultants } from "./consultants";
import { outputs } from "./outputs";

export const dependencyRiskEnum = pgEnum("dependency_risk", ["low", "medium", "high"]);

export const consultantDependencies = pgTable("consultant_dependencies", {
  id: uuid("id").primaryKey().defaultRandom(),
  providerConsultantId: uuid("provider_consultant_id").notNull().references(() => consultants.id, { onDelete: "cascade" }),
  dependentConsultantId: uuid("dependent_consultant_id").notNull().references(() => consultants.id, { onDelete: "cascade" }),
  outputId: uuid("output_id").references(() => outputs.id, { onDelete: "set null" }),
  detail: text("detail").notNull(),
  risk: dependencyRiskEnum("risk").notNull().default("medium"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});
