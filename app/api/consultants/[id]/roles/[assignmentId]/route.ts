import { and, eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { roleAssignments } from "@/db/schema";
import { can } from "@/lib/permissions";
import { getRequestIdentity } from "@/lib/request-auth";

const idSchema = z.string().uuid();
const updateSchema = z.object({
  title: z.string().trim().min(2).max(200).optional(),
  responsibilities: z.string().trim().max(5000).nullable().optional(),
  startDate: z.string().date().optional(),
  endDate: z.string().date().nullable().optional(),
}).refine((value) => Object.values(value).some((field) => field !== undefined), "Provide a field to update.");

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string; assignmentId: string }> }) {
  const identity = await getRequestIdentity();
  if (!identity) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!can(identity.role, "consultants:write")) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const parsed = updateSchema.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: "Invalid role assignment update", issues: parsed.error.flatten() }, { status: 400 });
  const { id, assignmentId } = await params;
  if (!idSchema.safeParse(id).success || !idSchema.safeParse(assignmentId).success) {
    return NextResponse.json({ error: "Invalid role assignment id" }, { status: 400 });
  }

  const current = await db.query.roleAssignments.findFirst({
    where: and(eq(roleAssignments.id, assignmentId), eq(roleAssignments.consultantId, id)),
  });
  if (!current) return NextResponse.json({ error: "Role assignment not found" }, { status: 404 });

  const nextStart = parsed.data.startDate ?? current.startDate.toISOString().slice(0, 10);
  const nextEnd = parsed.data.endDate === undefined
    ? current.endDate?.toISOString().slice(0, 10) ?? null
    : parsed.data.endDate;
  if (nextEnd && nextEnd < nextStart) {
    return NextResponse.json({ error: "End date must be on or after the start date." }, { status: 400 });
  }

  const [updated] = await db.update(roleAssignments).set({
    title: parsed.data.title,
    responsibilities: parsed.data.responsibilities,
    startDate: parsed.data.startDate ? new Date(`${parsed.data.startDate}T00:00:00.000Z`) : undefined,
    endDate: parsed.data.endDate === undefined
      ? undefined
      : parsed.data.endDate
        ? new Date(`${parsed.data.endDate}T00:00:00.000Z`)
        : null,
  }).where(and(eq(roleAssignments.id, assignmentId), eq(roleAssignments.consultantId, id))).returning();
  return NextResponse.json(updated);
}
