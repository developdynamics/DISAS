import { pgTable, text, uuid, integer, timestamp, pgEnum, real, uniqueIndex } from "drizzle-orm/pg-core";
import { consultants } from "./consultants";
import { outputs } from "./outputs";

// --- Level of Effort & Capacity ---
// How a consultant's weekly capacity is distributed across the outputs they support.
export const loeAllocations = pgTable("loe_allocations", {
  id: uuid("id").primaryKey().defaultRandom(),
  consultantId: uuid("consultant_id").notNull().references(() => consultants.id, { onDelete: "cascade" }),
  outputId: uuid("output_id").notNull().references(() => outputs.id, { onDelete: "cascade" }),
  allocatedHoursPerWeek: real("allocated_hours_per_week").notNull(),
  startDate: timestamp("start_date", { mode: "date" }).notNull(),
  endDate: timestamp("end_date", { mode: "date" }),
});

// --- Availability & Leave ---
export const leaveTypeEnum = pgEnum("leave_type", [
  "annual",
  "sick",
  "compassionate",
  "study",
  "unpaid",
  "off_day",
  "other",
]);

export const leaveBalances = pgTable("leave_balances", {
  id: uuid("id").primaryKey().defaultRandom(),
  consultantId: uuid("consultant_id").notNull().references(() => consultants.id, { onDelete: "cascade" }),
  leaveType: leaveTypeEnum("leave_type").notNull(),
  year: integer("year").notNull(),
  entitledDays: real("entitled_days").notNull(),
  usedDays: real("used_days").notNull().default(0),
}, (table) => ({
  consultantTypeYearUnique: uniqueIndex("leave_balances_consultant_type_year_unique").on(table.consultantId, table.leaveType, table.year),
}));

// --- Risk & Capacity Management flags (concept note §5) ---
// Recomputed on a schedule / on relevant writes; not the source of truth, just a
// materialised, queryable log so the leadership dashboard doesn't recompute live each time.
export const riskFlagTypeEnum = pgEnum("risk_flag_type", [
  "individual_overload",
  "team_imbalance",
  "unowned_output",
  "delayed_dependency",
  "deadline_overlap",
  "leave_workload_conflict",
]);

export const riskFlags = pgTable("risk_flags", {
  id: uuid("id").primaryKey().defaultRandom(),
  type: riskFlagTypeEnum("type").notNull(),
  consultantId: uuid("consultant_id").references(() => consultants.id, { onDelete: "cascade" }),
  outputId: uuid("output_id").references(() => outputs.id, { onDelete: "cascade" }),
  detail: text("detail"),
  detectedAt: timestamp("detected_at").notNull().defaultNow(),
  resolvedAt: timestamp("resolved_at"),
});
