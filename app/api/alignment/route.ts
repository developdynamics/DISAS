import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { clientProjects, clients, internalFunctions, pillars, portfolios } from "@/db/schema";
import { can } from "@/lib/permissions";
import { getRequestIdentity } from "@/lib/request-auth";

const createSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("pillar"), name: z.string().trim().min(2).max(200), leadConsultantId: z.string().uuid().nullable().optional() }),
  z.object({ kind: z.literal("portfolio"), name: z.string().trim().min(2).max(200), pillarId: z.string().uuid() }),
  z.object({ kind: z.literal("client"), name: z.string().trim().min(2).max(200) }),
  z.object({ kind: z.literal("client_project"), name: z.string().trim().min(2).max(200), clientId: z.string().uuid(), leadConsultantId: z.string().uuid().nullable().optional() }),
  z.object({ kind: z.literal("internal_function"), name: z.string().trim().min(2).max(200), leadConsultantId: z.string().uuid().nullable().optional() }),
]);

export async function GET() {
  const identity = await getRequestIdentity();
  if (!identity) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!can(identity.role, "alignment:read")) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const [pillarRows, portfolioRows, clientRows, projectRows, functionRows] = await Promise.all([
    db.select().from(pillars),
    db.select().from(portfolios),
    db.select().from(clients),
    db.select().from(clientProjects),
    db.select().from(internalFunctions),
  ]);
  return NextResponse.json({ pillars: pillarRows, portfolios: portfolioRows, clients: clientRows, clientProjects: projectRows, internalFunctions: functionRows });
}

export async function POST(req: NextRequest) {
  const identity = await getRequestIdentity();
  if (!identity) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (identity.role !== "admin") return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const parsed = createSchema.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: "Invalid alignment record", issues: parsed.error.flatten() }, { status: 400 });

  const value = parsed.data;
  if (value.kind === "pillar") {
    const [created] = await db.insert(pillars).values({ name: value.name, leadConsultantId: value.leadConsultantId }).returning();
    return NextResponse.json(created, { status: 201 });
  }
  if (value.kind === "portfolio") {
    const [created] = await db.insert(portfolios).values({ name: value.name, pillarId: value.pillarId }).returning();
    return NextResponse.json(created, { status: 201 });
  }
  if (value.kind === "client") {
    const created = await db.transaction(async (tx) => {
      const [client] = await tx.insert(clients).values({ name: value.name }).returning();
      await tx.insert(clientProjects).values({ clientId: client.id, name: "General" });
      return client;
    });
    return NextResponse.json(created, { status: 201 });
  }
  if (value.kind === "client_project") {
    const [created] = await db.insert(clientProjects).values({ name: value.name, clientId: value.clientId, leadConsultantId: value.leadConsultantId }).returning();
    return NextResponse.json(created, { status: 201 });
  }
  const [created] = await db.insert(internalFunctions).values({ name: value.name, leadConsultantId: value.leadConsultantId }).returning();
  return NextResponse.json(created, { status: 201 });
}
