import { pgTable, text, timestamp, uuid, pgEnum, primaryKey, integer, uniqueIndex } from "drizzle-orm/pg-core";

// Roles that drive DISAS permission checks throughout the app.
// admin      – full access, manages users/permissions
// manager    – manages workstreams, LOE allocation, approves leave
// consultant – manages own profile, views assigned work, submits leave/ISR
export const userRoleEnum = pgEnum("user_role", ["admin", "manager", "consultant"]);

export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  // Auth.js email sign-in can create a user without a display name.
  name: text("name"),
  email: text("email").notNull().unique(),
  emailVerified: timestamp("email_verified", { mode: "date" }),
  image: text("image"),
  role: userRoleEnum("role").notNull().default("consultant"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

// Required by the NextAuth Drizzle adapter
export const accounts = pgTable("accounts", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  type: text("type").notNull(),
  provider: text("provider").notNull(),
  providerAccountId: text("provider_account_id").notNull(),
  refresh_token: text("refresh_token"),
  access_token: text("access_token"),
  expires_at: integer("expires_at"),
  token_type: text("token_type"),
  scope: text("scope"),
  id_token: text("id_token"),
  session_state: text("session_state"),
}, (table) => ({
  providerAccountUnique: uniqueIndex("accounts_provider_account_unique").on(table.provider, table.providerAccountId),
}));

export const sessions = pgTable("sessions", {
  sessionToken: text("session_token").primaryKey(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  expires: timestamp("expires", { mode: "date" }).notNull(),
});


export const verificationTokens = pgTable(
  "verification_tokens",
  {
    identifier: text("identifier").notNull(),
    token: text("token").notNull(),
    expires: timestamp("expires", { mode: "date" }).notNull(),
  },
  (t) => ({ pk: primaryKey({ columns: [t.identifier, t.token] }) })
);
