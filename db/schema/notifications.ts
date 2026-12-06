import { index, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { consultants } from "./consultants";

export const notifications = pgTable("notifications", {
  id: uuid("id").primaryKey().defaultRandom(),
  recipientConsultantId: uuid("recipient_consultant_id").notNull().references(() => consultants.id, { onDelete: "cascade" }),
  actorConsultantId: uuid("actor_consultant_id").references(() => consultants.id, { onDelete: "set null" }),
  kind: text("kind").notNull(),
  title: text("title").notNull(),
  body: text("body").notNull(),
  href: text("href").notNull().default("/gendashboard"),
  readAt: timestamp("read_at"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (table) => ({
  recipientCreatedIdx: index("notifications_recipient_created_idx").on(table.recipientConsultantId, table.createdAt),
  recipientReadIdx: index("notifications_recipient_read_idx").on(table.recipientConsultantId, table.readAt),
}));
