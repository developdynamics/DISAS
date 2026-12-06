import { eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { activities, consultants, outputSupportingStaff, outputs } from "@/db/schema";
import { can } from "@/lib/permissions";
import { canReadOutput } from "@/lib/output-access";
import { getConsultantIdForUser, getRequestIdentity } from "@/lib/request-auth";
import { scoreOutput } from "@/lib/workload-score";
import { isUuid } from "@/lib/http-validation";

const patchSchema = z.object({
  domain: z.enum(["pillar", "client", "internal_ops"]).optional(),
  portfolioId: z.string().uuid().nullable().optional(),
  clientProjectId: z.string().uuid().nullable().optional(),
  internalFunctionId: z.string().uuid().nullable().optional(),
  name: z.string().trim().min(2).max(300).optional(),
  ownerConsultantId: z.string().uuid().optional(),
  status: z.enum(["not_started", "in_progress", "completed", "delayed", "cancelled"]).optional(),
  deadline: z.string().date().nullable().optional(),
  recurrence: z.enum(["one_off", "monthly", "quarterly", "ad_hoc"]).optional(),
  complexity: z.enum(["low", "medium", "high"]).optional(),
  timeRequirementHours: z.number().int().positive().nullable().optional(),
  stakeholderIntensity: z.enum(["low", "medium", "high"]).optional(),
  deliveryUrgency: z.enum(["low", "medium", "high"]).optional(),
}).refine((value) => Object.values(value).some((item) => item !== undefined), "Provide at least one field to update.");

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const identity = await getRequestIdentity();
  if (!identity) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;
  if (!isUuid(id)) return NextResponse.json({ error: "Invalid workstream id" }, { status: 400 });
  if (!await canReadOutput(identity, id)) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const output = await db.query.outputs.findFirst({ where: eq(outputs.id, id) });
  if (!output) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const [outputActivities, supporting] = await Promise.all([
    db.query.activities.findMany({ where: eq(activities.outputId, id) }),
    db.query.outputSupportingStaff.findMany({ where: eq(outputSupportingStaff.outputId, id) }),
  ]);
  return NextResponse.json({ ...output, activities: outputActivities, supportingConsultantIds: supporting.map((row) => row.consultantId) });
}

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const identity = await getRequestIdentity();
  if (!identity) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const canManageAny = can(identity.role, "outputs:write");
  const ownConsultantId = !canManageAny && can(identity.role, "outputs:write:self")
    ? await getConsultantIdForUser(identity.userId)
    : null;
  if (!canManageAny && !ownConsultantId) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const parsed = patchSchema.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: "Invalid workstream update", issues: parsed.error.flatten() }, { status: 400 });

  const { id } = await params;
  if (!isUuid(id)) return NextResponse.json({ error: "Invalid workstream id" }, { status: 400 });
  const current = await db.query.outputs.findFirst({ where: eq(outputs.id, id) });
  if (!current) return NextResponse.json({ error: "Workstream not found" }, { status: 404 });
  if (!canManageAny && current.ownerConsultantId !== ownConsultantId) {
    return NextResponse.json({ error: "You can only edit outputs you own" }, { status: 403 });
  }
  if (parsed.data.ownerConsultantId && parsed.data.ownerConsultantId !== current.ownerConsultantId) {
    if (!canManageAny) return NextResponse.json({ error: "Only managers and admins can reassign output ownership" }, { status: 403 });
    const owner = await db.query.consultants.findFirst({ columns: { id: true }, where: eq(consultants.id, parsed.data.ownerConsultantId) });
    if (!owner) return NextResponse.json({ error: "Selected output owner was not found" }, { status: 400 });
  }

  const domain = parsed.data.domain ?? current.domain;
  const alignmentWasEdited = parsed.data.domain !== undefined || parsed.data.portfolioId !== undefined
    || parsed.data.clientProjectId !== undefined || parsed.data.internalFunctionId !== undefined;
  const links = {
    portfolioId: parsed.data.portfolioId === undefined ? current.portfolioId : parsed.data.portfolioId,
    clientProjectId: parsed.data.clientProjectId === undefined ? current.clientProjectId : parsed.data.clientProjectId,
    internalFunctionId: parsed.data.internalFunctionId === undefined ? current.internalFunctionId : parsed.data.internalFunctionId,
  };
  if (alignmentWasEdited) {
    const expectedLink = domain === "pillar" ? "portfolioId" : domain === "client" ? "clientProjectId" : "internalFunctionId";
    if (parsed.data.domain !== undefined && parsed.data.domain !== current.domain && parsed.data[expectedLink] === undefined) {
      return NextResponse.json({ error: "Choose an alignment record for the selected output domain" }, { status: 400 });
    }
    if (!links[expectedLink]) {
      return NextResponse.json({ error: "Choose an alignment record for the selected output domain" }, { status: 400 });
    }
  }

  const activityRows = await db.select({ id: activities.id }).from(activities).where(eq(activities.outputId, id));
  const complexity = parsed.data.complexity ?? current.complexity;
  const stakeholderIntensity = parsed.data.stakeholderIntensity ?? current.stakeholderIntensity;
  const deliveryUrgency = parsed.data.deliveryUrgency ?? current.deliveryUrgency;
  const workloadScore = scoreOutput({ complexity, stakeholderIntensity, deliveryUrgency, activityCount: activityRows.length });
  const values = {
    ...parsed.data,
    ...(alignmentWasEdited ? {
      domain,
      portfolioId: domain === "pillar" ? links.portfolioId : null,
      clientProjectId: domain === "client" ? links.clientProjectId : null,
      internalFunctionId: domain === "internal_ops" ? links.internalFunctionId : null,
    } : {}),
    ...(ownConsultantId ? { ownerConsultantId: ownConsultantId } : {}),
    ...(canManageAny && parsed.data.ownerConsultantId ? { ownerConsultantId: parsed.data.ownerConsultantId } : {}),
    deadline: parsed.data.deadline === undefined ? undefined : parsed.data.deadline === null ? null : new Date(parsed.data.deadline),
    workloadScore,
    updatedAt: new Date(),
  };
  const [updated] = await db.update(outputs).set(values).where(eq(outputs.id, id)).returning();
  return NextResponse.json(updated);
}

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const identity = await getRequestIdentity();
  if (!identity) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (identity.role !== "admin") return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const { id } = await params;
  if (!isUuid(id)) return NextResponse.json({ error: "Invalid workstream id" }, { status: 400 });
  const [deleted] = await db.delete(outputs).where(eq(outputs.id, id)).returning({ id: outputs.id });
  if (!deleted) return NextResponse.json({ error: "Workstream not found" }, { status: 404 });
  return NextResponse.json({ ok: true });
}
