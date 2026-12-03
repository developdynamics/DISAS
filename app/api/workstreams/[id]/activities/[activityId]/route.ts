import { and, eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { activities } from "@/db/schema";
import { can } from "@/lib/permissions";
import { canReadOutput } from "@/lib/output-access";
import { recalculateOutputScore } from "@/lib/recalculate-output-score";
import { getConsultantIdForUser, getRequestIdentity } from "@/lib/request-auth";
import { isUuid } from "@/lib/http-validation";

const patchSchema = z.object({
  name: z.string().trim().min(2).max(300).optional(),
  status: z.enum(["not_started", "in_progress", "completed", "delayed", "cancelled"]).optional(),
  assignedConsultantId: z.string().uuid().nullable().optional(),
  dueDate: z.string().date().nullable().optional(),
}).refine((value) => Object.values(value).some((item) => item !== undefined), "Provide at least one field to update.");

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string; activityId: string }> }) {
  const identity = await getRequestIdentity();
  if (!identity) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const parsed = patchSchema.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: "Invalid activity update", issues: parsed.error.flatten() }, { status: 400 });

  const { id, activityId } = await params;
  if (!isUuid(id) || !isUuid(activityId)) return NextResponse.json({ error: "Invalid workstream or activity id" }, { status: 400 });
  if (!await canReadOutput(identity, id)) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const current = await db.query.activities.findFirst({ where: and(eq(activities.id, activityId), eq(activities.outputId, id)) });
  if (!current) return NextResponse.json({ error: "Activity not found" }, { status: 404 });

  if (!can(identity.role, "outputs:write")) {
    const consultantId = await getConsultantIdForUser(identity.userId);
    const keys = Object.keys(parsed.data);
    if (!consultantId || current.assignedConsultantId !== consultantId || keys.some((key) => key !== "status")) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
  }

  const [updated] = await db.update(activities).set({
    ...parsed.data,
    dueDate: parsed.data.dueDate === undefined ? undefined : parsed.data.dueDate === null ? null : new Date(parsed.data.dueDate),
  }).where(and(eq(activities.id, activityId), eq(activities.outputId, id))).returning();
  await recalculateOutputScore(id);
  return NextResponse.json(updated);
}

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string; activityId: string }> }) {
  const identity = await getRequestIdentity();
  if (!identity) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!can(identity.role, "outputs:write")) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const { id, activityId } = await params;
  if (!isUuid(id) || !isUuid(activityId)) return NextResponse.json({ error: "Invalid workstream or activity id" }, { status: 400 });
  const [deleted] = await db.delete(activities).where(and(eq(activities.id, activityId), eq(activities.outputId, id))).returning({ id: activities.id });
  if (!deleted) return NextResponse.json({ error: "Activity not found" }, { status: 404 });
  await recalculateOutputScore(id);
  return NextResponse.json({ ok: true });
}
