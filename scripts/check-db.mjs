import nextEnv from "@next/env";
import { neon } from "@neondatabase/serverless";

const { loadEnvConfig } = nextEnv;
loadEnvConfig(process.cwd());

const connections = [
  ["DATABASE_URL", process.env.DATABASE_URL?.trim()],
  [
    process.env.DIRECT_URL?.trim() ? "DIRECT_URL" : "DATABASE_URL_UNPOOLED",
    process.env.DIRECT_URL?.trim() || process.env.DATABASE_URL_UNPOOLED?.trim(),
  ],
];
let failed = false;

for (const [name, connectionString] of connections) {
  if (!connectionString) {
    console.error(`${name === "DATABASE_URL_UNPOOLED" ? "DIRECT_URL or DATABASE_URL_UNPOOLED" : name} is missing from env/.env.local.`);
    failed = true;
    continue;
  }

  try {
    const sql = neon(connectionString);
    await sql`select 1`;
    console.log(`${name} connection successful.`);
  } catch {
    console.error(`${name} failed. Check the project, branch, role, password, and URL in env/.env.local.`);
    failed = true;
  }
}

if (failed) process.exitCode = 1;
