import { drizzle } from "drizzle-orm/neon-http";
import { neon } from "@neondatabase/serverless";
import * as schema from "./schema";

const databaseUrl =
  process.env.DATABASE_URL?.trim() ||
  (process.env.NEXT_PHASE === "phase-production-build" ? "postgres://disas:disas@localhost:5432/disas_build" : undefined);

if (!databaseUrl) {
  throw new Error("DATABASE_URL is required before using the DISAS database client.");
}

const sql = neon(databaseUrl);
export const db = drizzle(sql, { schema });
