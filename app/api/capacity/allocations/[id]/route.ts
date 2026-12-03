import { eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { loeAllocations } from "@/db/schema";
import { can } from "@/lib/permissions";
import { getRequestIdentity } from "@/lib/request-auth";
import { isUuid } from "@/lib/http-validation";

const dateSchema = z.string().date();
const patchSchema = z.object({
  allocatedHoursPerWeek: z.number().finite().positive().max(80).optional(),
  startDate: dateSchema.optional(),
  endDate: dateSchema.nullable().optional(),
}).refine((value) => Object.values(value).some((item) => item !== undefined), "Provide a field to update.");

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const identity = await getRequestIdentity();
  if (!identity) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!can(identity.role, "loe:write")) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const parsed = patchSchema.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: "Invalid allocation update", issues: parsed.error.flatten() }, { status: 400 });
  const { id } = await params;
  if (!isUuid(id)) return NextResponse.json({ error: "Invalid allocation id" }, { status: 400 });
  const current = await db.query.loeAllocations.findFirst({ where: eq(loeAllocations.id, id) });
  if (!current) return NextResponse.json({ error: "Allocation not found" }, { status: 404 });

  const startDate = parsed.data.startDate ? new Date(parsed.data.startDate) : current.startDate;
  const endDate = parsed.data.endDate === undefined ? current.endDate : parsed.data.endDate ? new Date(parsed.data.endDate) : null;
  if (endDate && endDate < startDate) return NextResponse.json({ error: "End date must be on or after start date" }, { status: 400 });
  const [updated] = await db.update(loeAllocations).set({
    allocatedHoursPerWeek: parsed.data.allocatedHoursPerWeek,
    startDate: parsed.data.startDate ? new Date(parsed.data.startDate) : undefined,
    endDate: parsed.data.endDate === undefined ? undefined : endDate,
  }).where(eq(loeAllocations.id, id)).returning();
  return NextResponse.json(updated);
}

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const identity = await getRequestIdentity();
  if (!identity) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!can(identity.role, "loe:write")) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const { id } = await params;
  if (!isUuid(id)) return NextResponse.json({ error: "Invalid allocation id" }, { status: 400 });
  const [deleted] = await db.delete(loeAllocations).where(eq(loeAllocations.id, id)).returning({ id: loeAllocations.id });
  if (!deleted) return NextResponse.json({ error: "Allocation not found" }, { status: 404 });
  return NextResponse.json({ ok: true });
}
