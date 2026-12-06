import { integer, pgTable, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import { consultants } from "./consultants";

export const consultantKeyPortfolios = pgTable("consultant_key_portfolios", {
  id: uuid("id").primaryKey().defaultRandom(),
  consultantId: uuid("consultant_id").notNull().references(() => consultants.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (table) => ({
  consultantNameUnique: uniqueIndex("consultant_key_portfolios_consultant_name_unique").on(table.consultantId, table.name),
}));

export const consultantStrongSeconds = pgTable("consultant_strong_seconds", {
  id: uuid("id").primaryKey().defaultRandom(),
  consultantId: uuid("consultant_id").notNull().references(() => consultants.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (table) => ({
  consultantNameUnique: uniqueIndex("consultant_strong_seconds_consultant_name_unique").on(table.consultantId, table.name),
}));
