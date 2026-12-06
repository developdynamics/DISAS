import { and, eq, inArray } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { consultantDependencies, consultants, monthlyOutputActivities, monthlyOutputs } from "@/db/schema";
import { isMonthlyOutputPeriodOpen } from "@/lib/monthly-output-period";
import { getConsultantIdForUser, getRequestIdentity } from "@/lib/request-auth";
import { isUuid } from "@/lib/http-validation";

const activityUpdateSchema = z.object({
  week: z.number().int().min(1).max(4).optional(),
  name: z.string().trim().min(2).max(300).optional(),
  status: z.enum(["not_started", "in_progress", "completed", "delayed", "cancelled"]).optional(),
  assignedConsultantId: z.string().uuid().nullable().optional(),
  supportingConsultantIds: z.array(z.string().uuid()).max(30).optional(),
}).refine((value) => Object.values(value).some((item) => item !== undefined), "Provide a field to update.");

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string; activityId: string }> }) {
  const identity = await getRequestIdentity();
  if (!identity) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const consultantId = await getConsultantIdForUser(identity.userId);
  if (!consultantId) return NextResponse.json({ error: "Consultant profile is not provisioned" }, { status: 409 });
  const parsed = activityUpdateSchema.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: "Invalid activity update", issues: parsed.error.flatten() }, { status: 400 });
  const { id, activityId } = await params;
  if (!isUuid(id) || !isUuid(activityId)) return NextResponse.json({ error: "Invalid monthly output or activity id" }, { status: 400 });
  const [output, current] = await Promise.all([
    db.query.monthlyOutputs.findFirst({ where: eq(monthlyOutputs.id, id) }),
    db.query.monthlyOutputActivities.findFirst({ where: and(eq(monthlyOutputActivities.id, activityId), eq(monthlyOutputActivities.monthlyOutputId, id)) }),
  ]);
  if (!output || !current) return NextResponse.json({ error: "Activity not found" }, { status: 404 });
  if (!isMonthlyOutputPeriodOpen(output.year, output.month)) return NextResponse.json({ error: "This month is closed in East Africa time." }, { status: 409 });
  const isOwner = output.ownerConsultantId === consultantId;
  const assignedToMe = current.assignedConsultantId === consultantId;
  const onlyStatus = Object.keys(parsed.data).every((key) => key === "status");
  if (!isOwner && !assignedToMe) return NextResponse.json({ error: "Activity not found" }, { status: 404 });
  if (!isOwner && !onlyStatus) return NextResponse.json({ error: "Assigned people can only update activity status." }, { status: 403 });
  if (parsed.data.supportingConsultantIds && new Set(parsed.data.supportingConsultantIds).size !== parsed.data.supportingConsultantIds.length) return NextResponse.json({ error: "Each supporting person can only be selected once." }, { status: 400 });
  const supporterIds = parsed.data.supportingConsultantIds?.filter((item) => item !== consultantId);
  const peopleIds = [parsed.data.assignedConsultantId, ...(supporterIds ?? [])].filter((item): item is string => Boolean(item));
  if (peopleIds.length) {
    const people = await db.select({ id: consultants.id }).from(consultants).where(inArray(consultants.id, peopleIds));
    if (people.length !== new Set(peopleIds).size) return NextResponse.json({ error: "A selected person was not found." }, { status: 400 });
  }
  const updateQuery = db.update(monthlyOutputActivities).set({
      ...(parsed.data.week === undefined ? {} : { week: parsed.data.week }),
      ...(parsed.data.name === undefined ? {} : { name: parsed.data.name }),
      ...(parsed.data.status === undefined ? {} : { status: parsed.data.status }),
      ...(parsed.data.assignedConsultantId === undefined ? {} : { assignedConsultantId: parsed.data.assignedConsultantId }),
      updatedAt: new Date(),
    }).where(and(eq(monthlyOutputActivities.id, activityId), eq(monthlyOutputActivities.monthlyOutputId, id))).returning();
  let updated;
  if (parsed.data.supportingConsultantIds !== undefined) {
    const deleteSupport = db.delete(consultantDependencies).where(eq(consultantDependencies.monthlyOutputActivityId, activityId));
    const batchResult = supporterIds?.length
      ? await db.batch([
          updateQuery,
          deleteSupport,
          db.insert(consultantDependencies).values(supporterIds.map((providerConsultantId) => ({
            providerConsultantId,
            dependentConsultantId: parsed.data.assignedConsultantId ?? current.assignedConsultantId ?? consultantId,
            monthlyOutputId: id,
            monthlyOutputActivityId: activityId,
            detail: `Supporting activity: ${parsed.data.name ?? current.name}`,
            risk: "medium" as const,
          }))),
        ])
      : await db.batch([updateQuery, deleteSupport]);
    updated = batchResult[0][0];
  } else {
    [updated] = await updateQuery;
  }
  return NextResponse.json(updated);
}

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string; activityId: string }> }) {
  const identity = await getRequestIdentity();
  if (!identity) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const consultantId = await getConsultantIdForUser(identity.userId);
  if (!consultantId) return NextResponse.json({ error: "Consultant profile is not provisioned" }, { status: 409 });
  const { id, activityId } = await params;
  if (!isUuid(id) || !isUuid(activityId)) return NextResponse.json({ error: "Invalid monthly output or activity id" }, { status: 400 });
  const output = await db.query.monthlyOutputs.findFirst({ where: and(eq(monthlyOutputs.id, id), eq(monthlyOutputs.ownerConsultantId, consultantId)) });
  if (!output) return NextResponse.json({ error: "Monthly output not found" }, { status: 404 });
  if (!isMonthlyOutputPeriodOpen(output.year, output.month)) return NextResponse.json({ error: "This month is closed in East Africa time." }, { status: 409 });
  const [deleted] = await db.delete(monthlyOutputActivities).where(and(eq(monthlyOutputActivities.id, activityId), eq(monthlyOutputActivities.monthlyOutputId, id))).returning({ id: monthlyOutputActivities.id });
  if (!deleted) return NextResponse.json({ error: "Activity not found" }, { status: 404 });
  return NextResponse.json({ ok: true });
}
