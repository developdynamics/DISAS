import { pgTable, text, uuid, timestamp } from "drizzle-orm/pg-core";
import { consultants } from "./consultants";

// --- Domain 1: Pillar Work (core programmatic work) ---
export const pillars = pgTable("pillars", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull().unique(),
  leadConsultantId: uuid("lead_consultant_id").references(() => consultants.id),
});

export const portfolios = pgTable("portfolios", {
  id: uuid("id").primaryKey().defaultRandom(),
  pillarId: uuid("pillar_id").notNull().references(() => pillars.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
});

// --- Domain 2: Client Work (external projects & partners) ---
export const clients = pgTable("clients", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull().unique(),
});

export const clientProjects = pgTable("client_projects", {
  id: uuid("id").primaryKey().defaultRandom(),
  clientId: uuid("client_id").notNull().references(() => clients.id, { onDelete: "cascade" }),
  portfolioId: uuid("portfolio_id").references(() => portfolios.id, { onDelete: "set null" }),
  name: text("name").notNull(),
  leadConsultantId: uuid("lead_consultant_id").references(() => consultants.id),
});

// --- Domain 3: Internal Operations (enabling functions) ---
// Finance, HR, Communications, Strategy & Governance, B-Corp compliance, Impact Measurement & Learning
export const internalFunctions = pgTable("internal_functions", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull().unique(),
  leadConsultantId: uuid("lead_consultant_id").references(() => consultants.id),
});
