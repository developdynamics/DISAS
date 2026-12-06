import { pgTable, text, timestamp, uuid, integer, pgEnum, uniqueIndex } from "drizzle-orm/pg-core";
import { users } from "./auth";

export const consultantStatusEnum = pgEnum("consultant_status", [
  "active",
  "on_leave",
  "unavailable",
  "sick",
  "offboarded",
]);

// The Lynchpin information hub — one row per DD consultant, linked 1:1 to a user account.
export const consultants = pgTable("consultants", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  jobTitle: text("job_title").notNull(),
  organisationalAlignment: text("organisational_alignment"), // team / unit / practice area
  status: consultantStatusEnum("status").notNull().default("active"),
  weeklyCapacityHours: integer("weekly_capacity_hours").notNull().default(40),
  commercialAmbitionUsd: integer("commercial_ambition_usd").notNull().default(0),
  bio: text("bio"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
}, (table) => ({
  userUnique: uniqueIndex("consultants_user_id_unique").on(table.userId),
}));

// Free-text-free skills taxonomy so skills can be filtered/reported on.
export const skills = pgTable("skills", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull().unique(),
  category: text("category"), // e.g. "Technical", "Sector", "Language"
});

export const consultantSkills = pgTable("consultant_skills", {
  id: uuid("id").primaryKey().defaultRandom(),
  consultantId: uuid("consultant_id").notNull().references(() => consultants.id, { onDelete: "cascade" }),
  skillId: uuid("skill_id").notNull().references(() => skills.id, { onDelete: "cascade" }),
  proficiency: integer("proficiency"), // 1-5 self/manager rated
});

// Areas of expertise are broader than individual skills (e.g. "Public Financial Management")
export const expertiseAreas = pgTable("expertise_areas", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull().unique(),
});

export const consultantExpertise = pgTable("consultant_expertise", {
  id: uuid("id").primaryKey().defaultRandom(),
  consultantId: uuid("consultant_id").notNull().references(() => consultants.id, { onDelete: "cascade" }),
  expertiseAreaId: uuid("expertise_area_id").notNull().references(() => expertiseAreas.id, { onDelete: "cascade" }),
});

// Role/responsibility reassignment history — supports "Reassignment of roles and responsibilities"
export const roleAssignments = pgTable("role_assignments", {
  id: uuid("id").primaryKey().defaultRandom(),
  consultantId: uuid("consultant_id").notNull().references(() => consultants.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  responsibilities: text("responsibilities"),
  startDate: timestamp("start_date", { mode: "date" }).notNull(),
  endDate: timestamp("end_date", { mode: "date" }),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});
