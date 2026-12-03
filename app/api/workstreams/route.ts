import { desc, eq, inArray } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { activities, outputSupportingStaff, outputs } from "@/db/schema";
import { can } from "@/lib/permissions";
import { getConsultantIdForUser, getRequestIdentity } from "@/lib/request-auth";
import { scoreOutput } from "@/lib/workload-score";

const dateInput = z.string().date().optional();

const workstreamSchema = z.object({
  domain: z.enum(["pillar", "client", "internal_ops"]),
  portfolioId: z.string().uuid().optional(),
  clientProjectId: z.string().uuid().optional(),
  internalFunctionId: z.string().uuid().optional(),
  name: z.string().trim().min(2).max(300),
  ownerConsultantId: z.string().uuid().optional(),
  status: z.enum(["not_started", "in_progress", "completed", "delayed", "cancelled"]).default("not_started"),
  deadline: dateInput,
  recurrence: z.enum(["one_off", "monthly", "quarterly", "ad_hoc"]).default("one_off"),
  complexity: z.enum(["low", "medium", "high"]).default("medium"),
  timeRequirementHours: z.number().int().positive().optional(),
  stakeholderIntensity: z.enum(["low", "medium", "high"]).default("medium"),
  deliveryUrgency: z.enum(["low", "medium", "high"]).default("medium"),
}).superRefine((value, ctx) => {
  const expectedLink = value.domain === "pillar" ? "portfolioId" : value.domain === "client" ? "clientProjectId" : "internalFunctionId";
  const links = ["portfolioId", "clientProjectId", "internalFunctionId"] as const;
  if (links.filter((key) => value[key] !== undefined).length !== 1 || !value[expectedLink]) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: [expectedLink],
      message: `A ${value.domain} workstream must link to exactly one matching alignment record.`,
    });
  }
});

export async function GET() {
  const identity = await getRequestIdentity();
  if (!identity) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!can(identity.role, "outputs:read")) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  let rows;
  if (can(identity.role, "outputs:write")) {
    rows = await db.query.outputs.findMany({ orderBy: [desc(outputs.createdAt)] });
  } else {
    const consultantId = await getConsultantIdForUser(identity.userId);
    if (!consultantId) return NextResponse.json({ error: "Consultant profile is not provisioned" }, { status: 409 });
    const [owned, supporting, assigned] = await Promise.all([
      db.select({ id: outputs.id }).from(outputs).where(eq(outputs.ownerConsultantId, consultantId)),
      db.select({ id: outputSupportingStaff.outputId }).from(outputSupportingStaff).where(eq(outputSupportingStaff.consultantId, consultantId)),
      db.select({ id: activities.outputId }).from(activities).where(eq(activities.assignedConsultantId, consultantId)),
    ]);
    const visibleIds = [...new Set([...owned, ...supporting, ...assigned].map((row) => row.id))];
    rows = visibleIds.length
      ? await db.query.outputs.findMany({ where: inArray(outputs.id, visibleIds), orderBy: [desc(outputs.createdAt)] })
      : [];
  }

  if (rows.length === 0) return NextResponse.json([]);
  const outputIds = rows.map((output) => output.id);
  const [activityRows, supportingRows] = await Promise.all([
    db.query.activities.findMany({ where: inArray(activities.outputId, outputIds) }),
    db.query.outputSupportingStaff.findMany({ where: inArray(outputSupportingStaff.outputId, outputIds) }),
  ]);
  const activitiesByOutput = new Map<string, typeof activityRows>();
  activityRows.forEach((activity) => activitiesByOutput.set(activity.outputId, [...(activitiesByOutput.get(activity.outputId) ?? []), activity]));
  const staffByOutput = new Map<string, string[]>();
  supportingRows.forEach((staff) => staffByOutput.set(staff.outputId, [...(staffByOutput.get(staff.outputId) ?? []), staff.consultantId]));

  return NextResponse.json(rows.map((output) => ({
    ...output,
    activities: activitiesByOutput.get(output.id) ?? [],
    supportingConsultantIds: staffByOutput.get(output.id) ?? [],
  })));
}

export async function POST(req: NextRequest) {
  const identity = await getRequestIdentity();
  if (!identity) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const canManageAny = can(identity.role, "outputs:write");
  const ownConsultantId = !canManageAny && can(identity.role, "outputs:write:self")
    ? await getConsultantIdForUser(identity.userId)
    : null;
  if (!canManageAny && !ownConsultantId) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const parsed = workstreamSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid workstream", issues: parsed.error.flatten() }, { status: 400 });
  }

  const body = parsed.data;
  if (canManageAny && !body.ownerConsultantId) {
    return NextResponse.json({ error: "Choose an output owner" }, { status: 400 });
  }
  const workloadScore = scoreOutput({
    complexity: body.complexity,
    stakeholderIntensity: body.stakeholderIntensity,
    deliveryUrgency: body.deliveryUrgency,
    activityCount: 0,
  });
  const [created] = await db.insert(outputs).values({
    ...body,
    ownerConsultantId: ownConsultantId ?? body.ownerConsultantId!,
    deadline: body.deadline ? new Date(body.deadline) : null,
    timeRequirementHours: body.timeRequirementHours ?? null,
    workloadScore,
  }).returning();

  return NextResponse.json({ ...created, activities: [], supportingConsultantIds: [] }, { status: 201 });
}
