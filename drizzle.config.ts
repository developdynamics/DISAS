import { defineConfig } from "drizzle-kit";
import { loadEnvConfig } from "@next/env";

loadEnvConfig(process.cwd());

const directUrl = process.env.DIRECT_URL?.trim() || process.env.DATABASE_URL_UNPOOLED?.trim();
const commandNeedsDirectConnection = process.argv.some((argument) => ["migrate", "studio", "push"].includes(argument));
const connectionUrl = directUrl || (!commandNeedsDirectConnection ? process.env.DATABASE_URL?.trim() : undefined);

if (commandNeedsDirectConnection && !connectionUrl) {
  throw new Error("Set DIRECT_URL (or Neon CLI's DATABASE_URL_UNPOOLED) to a direct, unpooled Postgres URL before running migrations.");
}

if (commandNeedsDirectConnection && connectionUrl && new URL(connectionUrl).hostname.includes("-pooler")) {
  throw new Error("Drizzle migrations require a direct Postgres URL; the configured connection uses Neon pooling.");
}

export default defineConfig({
  schema: "./db/schema/index.ts",
  out: "./db/migrations",
  dialect: "postgresql",
  dbCredentials: {
    url: connectionUrl || "postgres://generate:generate@localhost:5432/disas_generate",
  },
  strict: true,
  verbose: true,
});
