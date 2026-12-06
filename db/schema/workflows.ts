import { pgTable, text, uuid, real, timestamp, pgEnum } from "drizzle-orm/pg-core";
import { consultants } from "./consultants";
import { outputs } from "./outputs";
import { leaveTypeEnum } from "./capacity";

// --- 2.1 PTO / Leave Request Workflow ---
// Requestor -> First Approver (Line Manager / Pillar Lead) -> Second Approver (HR / Leadership)
export const leaveRequestStatusEnum = pgEnum("leave_request_status", [
  "pending_manager",
  "pending_hr",
  "approved",
  "declined",
  "adjustment_requested",
]);

export const leaveRequests = pgTable("leave_requests", {
  id: uuid("id").primaryKey().defaultRandom(),
  consultantId: uuid("consultant_id").notNull().references(() => consultants.id, { onDelete: "cascade" }),
  leaveType: leaveTypeEnum("leave_type").notNull(),
  startDate: timestamp("start_date", { mode: "date" }).notNull(),
  endDate: timestamp("end_date", { mode: "date" }).notNull(),
  workloadSupportNote: text("workload_support_note"), // who covers the requestor's outputs
  status: leaveRequestStatusEnum("status").notNull().default("pending_manager"),

  managerRecipientId: uuid("manager_recipient_id").references(() => consultants.id),
  hrRecipientId: uuid("hr_recipient_id").references(() => consultants.id),
  managerApproverId: uuid("manager_approver_id").references(() => consultants.id),
  managerDecisionAt: timestamp("manager_decision_at"),
  managerNote: text("manager_note"),

  hrApproverId: uuid("hr_approver_id").references(() => consultants.id),
  hrDecisionAt: timestamp("hr_decision_at"),
  hrNote: text("hr_note"),

  createdAt: timestamp("created_at").notNull().defaultNow(),
});

// --- 2.2 Logistics / Procurement / Field Work Requests ---
// Requestor -> First Approver (Team/Pillar Lead) -> Second Approver (Finance + Leadership)
export const operationalRequestTypeEnum = pgEnum("operational_request_type", [
  "procurement",
  "travel",
  "field_activity",
  "logistics",
]);
export const operationalRequestStatusEnum = pgEnum("operational_request_status", [
  "pending_lead",
  "pending_finance",
  "approved",
  "declined",
]);

export const operationalRequests = pgTable("operational_requests", {
  id: uuid("id").primaryKey().defaultRandom(),
  consultantId: uuid("consultant_id").notNull().references(() => consultants.id, { onDelete: "cascade" }),
  type: operationalRequestTypeEnum("type").notNull(),
  purpose: text("purpose").notNull(),
  budgetEstimate: real("budget_estimate").notNull(),
  budgetCurrency: text("budget_currency").notNull().default("KES"),
  timeFrameStart: timestamp("time_frame_start", { mode: "date" }),
  timeFrameEnd: timestamp("time_frame_end", { mode: "date" }),
  location: text("location"),
  budgetNotes: text("budget_notes"),
  costActual: real("cost_actual"),
  outputId: uuid("output_id").references(() => outputs.id), // which output/portfolio this supports
  status: operationalRequestStatusEnum("status").notNull().default("pending_lead"),

  leadApproverId: uuid("lead_approver_id").references(() => consultants.id),
  leadDecisionAt: timestamp("lead_decision_at"),
  leadNote: text("lead_note"),

  financeApproverId: uuid("finance_approver_id").references(() => consultants.id),
  financeDecisionAt: timestamp("finance_decision_at"),
  financeNote: text("finance_note"),

  createdAt: timestamp("created_at").notNull().defaultNow(),
});

// --- Internal Service Requests (ISR) ---
export const isrStatusEnum = pgEnum("isr_status", ["open", "in_progress", "resolved", "closed"]);

export const isrTickets = pgTable("isr_tickets", {
  id: uuid("id").primaryKey().defaultRandom(),
  requesterId: uuid("requester_id").notNull().references(() => consultants.id, { onDelete: "cascade" }),
  subject: text("subject").notNull(),
  description: text("description").notNull(),
  category: text("category"), // e.g. IT, Facilities, HR, Admin
  status: isrStatusEnum("status").notNull().default("open"),
  assignedToId: uuid("assigned_to_id").references(() => consultants.id),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  resolvedAt: timestamp("resolved_at"),
});

export const isrMessages = pgTable("isr_messages", {
  id: uuid("id").primaryKey().defaultRandom(),
  ticketId: uuid("ticket_id").notNull().references(() => isrTickets.id, { onDelete: "cascade" }),
  authorConsultantId: uuid("author_consultant_id").notNull().references(() => consultants.id, { onDelete: "cascade" }),
  body: text("body").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});
