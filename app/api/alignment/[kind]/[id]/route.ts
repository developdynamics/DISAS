import { eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { clientProjects, clients, internalFunctions, outputs, pillars, portfolios } from "@/db/schema";
import { getRequestIdentity } from "@/lib/request-auth";
import { isUuid } from "@/lib/http-validation";

const patchSchema = z.object({
  name: z.string().trim().min(2).max(200).optional(),
  leadConsultantId: z.string().uuid().nullable().optional(),
  pillarId: z.string().uuid().optional(),
  clientId: z.string().uuid().optional(),
  portfolioId: z.string().uuid().nullable().optional(),
}).refine((value) => Object.values(value).some((item) => item !== undefined), "Provide a field to update.");

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ kind: string; id: string }> }) {
  const identity = await getRequestIdentity();
  if (!identity) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (identity.role !== "admin") return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const parsed = patchSchema.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: "Invalid alignment update", issues: parsed.error.flatten() }, { status: 400 });
  const { kind, id } = await params;
  if (!isUuid(id)) return NextResponse.json({ error: "Invalid alignment record id" }, { status: 400 });
  let updated: unknown;

  if (kind === "pillar") {
    const [row] = await db.update(pillars).set(parsed.data).where(eq(pillars.id, id)).returning();
    updated = row;
  } else if (kind === "portfolio") {
    const [row] = await db.update(portfolios).set({ name: parsed.data.name, pillarId: parsed.data.pillarId }).where(eq(portfolios.id, id)).returning();
    updated = row;
  } else if (kind === "client") {
    const [row] = await db.update(clients).set({ name: parsed.data.name }).where(eq(clients.id, id)).returning();
    updated = row;
  } else if (kind === "client_project") {
    const [row] = await db.update(clientProjects).set({ name: parsed.data.name, clientId: parsed.data.clientId, portfolioId: parsed.data.portfolioId, leadConsultantId: parsed.data.leadConsultantId }).where(eq(clientProjects.id, id)).returning();
    updated = row;
  } else if (kind === "internal_function") {
    const [row] = await db.update(internalFunctions).set({ name: parsed.data.name, leadConsultantId: parsed.data.leadConsultantId }).where(eq(internalFunctions.id, id)).returning();
    updated = row;
  } else {
    return NextResponse.json({ error: "Unknown alignment record type" }, { status: 404 });
  }

  if (!updated) return NextResponse.json({ error: "Alignment record not found" }, { status: 404 });
  return NextResponse.json(updated);
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ kind: string; id: string }> }) {
  const identity = await getRequestIdentity();
  if (!identity) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (identity.role !== "admin") return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const { kind, id } = await params;
  if (!isUuid(id)) return NextResponse.json({ error: "Invalid alignment record id" }, { status: 400 });

  if (kind === "pillar") {
    const child = await db.query.portfolios.findFirst({ where: eq(portfolios.pillarId, id) });
    if (child) return NextResponse.json({ error: "Delete this pillar's strategic homes first." }, { status: 409 });
    const [deleted] = await db.delete(pillars).where(eq(pillars.id, id)).returning({ id: pillars.id });
    return deleted ? NextResponse.json({ ok: true }) : NextResponse.json({ error: "Pillar not found" }, { status: 404 });
  }

  if (kind === "portfolio") {
    const used = await db.query.outputs.findFirst({ where: eq(outputs.portfolioId, id) });
    if (used) return NextResponse.json({ error: "This strategic home is used by existing outputs. Reassign those outputs first." }, { status: 409 });
    const [deleted] = await db.delete(portfolios).where(eq(portfolios.id, id)).returning({ id: portfolios.id });
    return deleted ? NextResponse.json({ ok: true }) : NextResponse.json({ error: "Strategic home not found" }, { status: 404 });
  }

  if (kind === "client") {
    const childProjects = await db.query.clientProjects.findMany({ where: eq(clientProjects.clientId, id) });
    if (childProjects.some((project) => project.name !== "General")) {
      return NextResponse.json({ error: "Delete this client's project-specific options first." }, { status: 409 });
    }
    const defaultProject = childProjects[0];
    if (defaultProject && await db.query.outputs.findFirst({ where: eq(outputs.clientProjectId, defaultProject.id) })) {
      return NextResponse.json({ error: "This client is used by existing outputs. Reassign those outputs first." }, { status: 409 });
    }
    if (defaultProject) {
      const [, deleted] = await db.batch([
        db.delete(clientProjects).where(eq(clientProjects.id, defaultProject.id)),
        db.delete(clients).where(eq(clients.id, id)).returning({ id: clients.id }),
      ]);
      return deleted[0] ? NextResponse.json({ ok: true }) : NextResponse.json({ error: "Client not found" }, { status: 404 });
    }
    const [deleted] = await db.delete(clients).where(eq(clients.id, id)).returning({ id: clients.id });
    return deleted ? NextResponse.json({ ok: true }) : NextResponse.json({ error: "Client not found" }, { status: 404 });
  }

  if (kind === "client_project") {
    const used = await db.query.outputs.findFirst({ where: eq(outputs.clientProjectId, id) });
    if (used) return NextResponse.json({ error: "This client project is used by existing outputs. Reassign those outputs first." }, { status: 409 });
    const [deleted] = await db.delete(clientProjects).where(eq(clientProjects.id, id)).returning({ id: clientProjects.id });
    return deleted ? NextResponse.json({ ok: true }) : NextResponse.json({ error: "Client project not found" }, { status: 404 });
  }

  if (kind === "internal_function") {
    const used = await db.query.outputs.findFirst({ where: eq(outputs.internalFunctionId, id) });
    if (used) return NextResponse.json({ error: "This internal function is used by existing outputs. Reassign those outputs first." }, { status: 409 });
    const [deleted] = await db.delete(internalFunctions).where(eq(internalFunctions.id, id)).returning({ id: internalFunctions.id });
    return deleted ? NextResponse.json({ ok: true }) : NextResponse.json({ error: "Internal function not found" }, { status: 404 });
  }

  return NextResponse.json({ error: "Unknown alignment record type" }, { status: 404 });
}
