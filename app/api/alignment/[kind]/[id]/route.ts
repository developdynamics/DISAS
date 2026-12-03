import { eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { clientProjects, clients, internalFunctions, pillars, portfolios } from "@/db/schema";
import { can } from "@/lib/permissions";
import { getRequestIdentity } from "@/lib/request-auth";
import { isUuid } from "@/lib/http-validation";

const patchSchema = z.object({
  name: z.string().trim().min(2).max(200).optional(),
  leadConsultantId: z.string().uuid().nullable().optional(),
  pillarId: z.string().uuid().optional(),
  clientId: z.string().uuid().optional(),
}).refine((value) => Object.values(value).some((item) => item !== undefined), "Provide a field to update.");

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ kind: string; id: string }> }) {
  const identity = await getRequestIdentity();
  if (!identity) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!can(identity.role, "alignment:write")) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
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
    const [row] = await db.update(clientProjects).set({ name: parsed.data.name, clientId: parsed.data.clientId, leadConsultantId: parsed.data.leadConsultantId }).where(eq(clientProjects.id, id)).returning();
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
