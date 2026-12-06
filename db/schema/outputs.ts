import { pgTable, text, uuid, integer, timestamp, pgEnum, primaryKey, uniqueIndex } from "drizzle-orm/pg-core";
import { consultants } from "./consultants";
import { portfolios, clientProjects, internalFunctions } from "./alignment";

export const outputDomainEnum = pgEnum("output_domain", ["pillar", "client", "internal_ops"]);
export const outputStatusEnum = pgEnum("output_status", [
  "not_started",
  "in_progress",
  "completed",
  "delayed",
  "cancelled",
]);
export const complexityEnum = pgEnum("complexity", ["low", "medium", "high"]);
export const recurrenceEnum = pgEnum("recurrence", ["one_off", "monthly", "quarterly", "ad_hoc"]);

export const workItemOptions = pgTable("work_item_options", {
  id: uuid("id").primaryKey().defaultRandom(),
  category: text("category").notNull(),
  name: text("name").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (table) => ({ categoryNameUnique: uniqueIndex("work_item_options_category_name_unique").on(table.category, table.name) }));

// A single "output" is the unit of work tracked everywhere in DISAS — it belongs to
// exactly one of the three alignment domains (enforced in the API layer, not the DB,
// since Postgres has no clean native XOR-FK constraint).
export const outputs = pgTable("outputs", {
  id: uuid("id").primaryKey().defaultRandom(),
  domain: outputDomainEnum("domain").notNull(),
  portfolioId: uuid("portfolio_id").references(() => portfolios.id, { onDelete: "cascade" }),
  clientProjectId: uuid("client_project_id").references(() => clientProjects.id, { onDelete: "cascade" }),
  internalFunctionId: uuid("internal_function_id").references(() => internalFunctions.id, { onDelete: "cascade" }),

  name: text("name").notNull(),
  ownerConsultantId: uuid("owner_consultant_id").notNull().references(() => consultants.id),
  status: outputStatusEnum("status").notNull().default("not_started"),
  deadline: timestamp("deadline", { mode: "date" }),
  recurrence: recurrenceEnum("recurrence").default("one_off"),

  // Workload Scoring System inputs (concept note §4.1)
  complexity: complexityEnum("complexity").notNull().default("medium"),
  timeRequirementHours: integer("time_requirement_hours"),
  stakeholderIntensity: complexityEnum("stakeholder_intensity").notNull().default("medium"),
  deliveryUrgency: complexityEnum("delivery_urgency").notNull().default("medium"),

  // Denormalised, recalculated server-side whenever the fields above or the activity
  // count change: complexity(1/3/5) + urgency(1/3/5) + stakeholder(1/3/5) + activityCount.
  workloadScore: integer("workload_score").notNull().default(0),

  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

// Many-to-many: an output can have several supporting staff beyond its single owner.
export const outputSupportingStaff = pgTable(
  "output_supporting_staff",
  {
    outputId: uuid("output_id").notNull().references(() => outputs.id, { onDelete: "cascade" }),
    consultantId: uuid("consultant_id").notNull().references(() => consultants.id, { onDelete: "cascade" }),
  },
  (t) => ({ pk: primaryKey({ columns: [t.outputId, t.consultantId] }) })
);

// Granular tasks contributing to an output — count feeds the workload score.
export const activities = pgTable("activities", {
  id: uuid("id").primaryKey().defaultRandom(),
  outputId: uuid("output_id").notNull().references(() => outputs.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  status: outputStatusEnum("status").notNull().default("not_started"),
  assignedConsultantId: uuid("assigned_consultant_id").references(() => consultants.id),
  dueDate: timestamp("due_date", { mode: "date" }),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const monthlyOutputs = pgTable("monthly_outputs", {
  id: uuid("id").primaryKey().defaultRandom(),
  ownerConsultantId: uuid("owner_consultant_id").notNull().references(() => consultants.id, { onDelete: "cascade" }),
  year: integer("year").notNull(),
  month: integer("month").notNull(),
  domain: outputDomainEnum("domain").notNull(),
  portfolioId: uuid("portfolio_id").references(() => portfolios.id, { onDelete: "set null" }),
  clientProjectId: uuid("client_project_id").references(() => clientProjects.id, { onDelete: "set null" }),
  internalFunctionId: uuid("internal_function_id").references(() => internalFunctions.id, { onDelete: "set null" }),
  name: text("name").notNull(),
  status: outputStatusEnum("status").notNull().default("not_started"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
}, (table) => ({ ownerPeriodNameUnique: uniqueIndex("monthly_outputs_owner_period_name_unique").on(table.ownerConsultantId, table.year, table.month, table.name) }));

export const monthlyOutputActivities = pgTable("monthly_output_activities", {
  id: uuid("id").primaryKey().defaultRandom(),
  monthlyOutputId: uuid("monthly_output_id").notNull().references(() => monthlyOutputs.id, { onDelete: "cascade" }),
  week: integer("week").notNull(),
  name: text("name").notNull(),
  status: outputStatusEnum("status").notNull().default("not_started"),
  assignedConsultantId: uuid("assigned_consultant_id").references(() => consultants.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});
