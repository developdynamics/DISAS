import { eq } from "drizzle-orm";
import { randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { clientProjects, clients, internalFunctions, pillars, portfolios } from "@/db/schema";
import { can } from "@/lib/permissions";
import { getRequestIdentity } from "@/lib/request-auth";

const createSchema = z.union([
  z.object({ kind: z.literal("pillar"), name: z.string().trim().min(2).max(200), leadConsultantId: z.string().uuid().nullable().optional() }),
  z.object({ kind: z.literal("portfolio"), name: z.string().trim().min(2).max(200), pillarId: z.string().uuid() }),
  z.object({ kind: z.literal("client"), name: z.string().trim().min(2).max(200) }),
  z.object({ kind: z.literal("client_project"), name: z.string().trim().min(2).max(200), clientId: z.string().uuid().optional(), newClientName: z.string().trim().min(2).max(200).optional(), portfolioId: z.string().uuid(), leadConsultantId: z.string().uuid().nullable().optional() }).refine((value) => Boolean(value.clientId) !== Boolean(value.newClientName), { path: ["clientId"], message: "Choose an existing client or add a new client." }),
  z.object({ kind: z.literal("internal_function"), name: z.string().trim().min(2).max(200), leadConsultantId: z.string().uuid().nullable().optional() }),
]);

export async function GET() {
  const identity = await getRequestIdentity();
  if (!identity) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!can(identity.role, "alignment:read")) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  try {
    const [pillarRows, portfolioRows, clientRows, projectRows, functionRows] = await Promise.all([
      db.select().from(pillars),
      db.select().from(portfolios),
      db.select().from(clients),
      db.select().from(clientProjects),
      db.select().from(internalFunctions),
    ]);
    return NextResponse.json({ pillars: pillarRows, portfolios: portfolioRows, clients: clientRows, clientProjects: projectRows, internalFunctions: functionRows });
  } catch (error) {
    console.error("Failed to load alignment records:", error);
    return NextResponse.json({ error: "Could not load alignment records from the database." }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const identity = await getRequestIdentity();
  if (!identity) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (identity.role !== "admin") return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const payload = await req.json().catch(() => null);
  const parsed = createSchema.safeParse(payload);
  if (!parsed.success) return NextResponse.json({ error: "Invalid alignment record", issues: parsed.error.flatten() }, { status: 400 });

  const value = parsed.data;
  try {
  if (value.kind === "pillar") {
    const [created] = await db.insert(pillars).values({ name: value.name, leadConsultantId: value.leadConsultantId }).returning();
    return NextResponse.json(created, { status: 201 });
  }
  if (value.kind === "portfolio") {
    const [created] = await db.insert(portfolios).values({ name: value.name, pillarId: value.pillarId }).returning();
    return NextResponse.json(created, { status: 201 });
  }
  if (value.kind === "client") {
    const [created] = await db.insert(clients).values({ name: value.name }).returning();
    return NextResponse.json(created, { status: 201 });
  }
  if (value.kind === "client_project") {
    if (value.clientId && !await db.query.clients.findFirst({ columns: { id: true }, where: eq(clients.id, value.clientId) })) {
      return NextResponse.json({ error: "The selected client was not found. Refresh and try again." }, { status: 400 });
    }
    if (value.portfolioId && !await db.query.portfolios.findFirst({ columns: { id: true }, where: eq(portfolios.id, value.portfolioId) })) {
      return NextResponse.json({ error: "The selected strategic home was not found. Refresh and try again." }, { status: 400 });
    }
    let created;
    if (value.newClientName) {
      const clientId = randomUUID();
      const [, projectRows] = await db.batch([
        db.insert(clients).values({ id: clientId, name: value.newClientName }),
        db.insert(clientProjects).values({ name: value.name, clientId, portfolioId: value.portfolioId, leadConsultantId: value.leadConsultantId }).returning(),
      ]);
      created = { ...projectRows[0], newClient: true };
    } else {
      const [project] = await db.insert(clientProjects).values({ name: value.name, clientId: value.clientId!, portfolioId: value.portfolioId, leadConsultantId: value.leadConsultantId }).returning();
      created = { ...project, newClient: false };
    }
    return NextResponse.json(created, { status: 201 });
  }
  const [created] = await db.insert(internalFunctions).values({ name: value.name, leadConsultantId: value.leadConsultantId }).returning();
  return NextResponse.json(created, { status: 201 });
  } catch (error) {
    console.error("Failed to save alignment record:", error);
    return NextResponse.json({ error: "Could not save the alignment record. Check for an existing name or an unavailable database, then try again." }, { status: 500 });
  }
}
