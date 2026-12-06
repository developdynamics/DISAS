import { and, eq, inArray, isNull } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { clientProjects, consultantDependencies, consultants, internalFunctions, monthlyOutputs, portfolios } from "@/db/schema";
import { isMonthlyOutputPeriodOpen } from "@/lib/monthly-output-period";
import { getConsultantIdForUser, getRequestIdentity } from "@/lib/request-auth";
import { isUuid } from "@/lib/http-validation";

const updateSchema = z.object({
  domain: z.enum(["pillar", "client", "internal_ops"]).optional(),
  portfolioId: z.string().uuid().nullable().optional(),
  clientProjectId: z.string().uuid().nullable().optional(),
  internalFunctionId: z.string().uuid().nullable().optional(),
  name: z.string().trim().min(2).max(300).optional(),
  status: z.enum(["not_started", "in_progress", "completed", "delayed", "cancelled"]).optional(),
  supportingConsultantIds: z.array(z.string().uuid()).max(30).optional(),
}).refine((value) => Object.values(value).some((item) => item !== undefined), "Provide a field to update.");

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const identity = await getRequestIdentity();
  if (!identity) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const consultantId = await getConsultantIdForUser(identity.userId);
  if (!consultantId) return NextResponse.json({ error: "Consultant profile is not provisioned" }, { status: 409 });
  const parsed = updateSchema.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: "Invalid monthly output update", issues: parsed.error.flatten() }, { status: 400 });
  const { id } = await params;
  if (!isUuid(id)) return NextResponse.json({ error: "Invalid monthly output id" }, { status: 400 });
  const current = await db.query.monthlyOutputs.findFirst({ where: and(eq(monthlyOutputs.id, id), eq(monthlyOutputs.ownerConsultantId, consultantId)) });
  if (!current) return NextResponse.json({ error: "Monthly output not found" }, { status: 404 });
  if (!isMonthlyOutputPeriodOpen(current.year, current.month)) return NextResponse.json({ error: "This month is closed in East Africa time." }, { status: 409 });

  const data = parsed.data;
  const domain = data.domain ?? current.domain;
  const links = {
    portfolioId: data.portfolioId === undefined ? current.portfolioId : data.portfolioId,
    clientProjectId: data.clientProjectId === undefined ? current.clientProjectId : data.clientProjectId,
    internalFunctionId: data.internalFunctionId === undefined ? current.internalFunctionId : data.internalFunctionId,
  };
  const alignmentChanged = data.domain !== undefined || data.portfolioId !== undefined || data.clientProjectId !== undefined || data.internalFunctionId !== undefined;
  const expectedLink = domain === "pillar" ? "portfolioId" : domain === "client" ? "clientProjectId" : "internalFunctionId";
  if (alignmentChanged && !links[expectedLink]) return NextResponse.json({ error: "Choose an alignment option that matches this output domain." }, { status: 400 });
  if (alignmentChanged) {
    const alignmentExists = domain === "pillar"
      ? Boolean(await db.query.portfolios.findFirst({ columns: { id: true }, where: eq(portfolios.id, links.portfolioId!) }))
      : domain === "client"
        ? Boolean(await db.query.clientProjects.findFirst({ columns: { id: true }, where: eq(clientProjects.id, links.clientProjectId!) }))
        : Boolean(await db.query.internalFunctions.findFirst({ columns: { id: true }, where: eq(internalFunctions.id, links.internalFunctionId!) }));
    if (!alignmentExists) return NextResponse.json({ error: "The selected alignment option was not found." }, { status: 400 });
  }
  if (data.supportingConsultantIds && new Set(data.supportingConsultantIds).size !== data.supportingConsultantIds.length) {
    return NextResponse.json({ error: "Each supporting person can only be selected once." }, { status: 400 });
  }
  const supporters = data.supportingConsultantIds?.filter((item) => item !== consultantId);
  if (supporters?.length) {
    const found = await db.select({ id: consultants.id }).from(consultants).where(inArray(consultants.id, supporters));
    if (found.length !== supporters.length) return NextResponse.json({ error: "A selected supporting person was not found." }, { status: 400 });
  }

  const updateQuery = db.update(monthlyOutputs).set({
      ...(data.name === undefined ? {} : { name: data.name }),
      ...(data.status === undefined ? {} : { status: data.status }),
      ...(alignmentChanged ? {
        domain,
        portfolioId: domain === "pillar" ? links.portfolioId : null,
        clientProjectId: domain === "client" ? links.clientProjectId : null,
        internalFunctionId: domain === "internal_ops" ? links.internalFunctionId : null,
      } : {}),
      updatedAt: new Date(),
    }).where(and(eq(monthlyOutputs.id, id), eq(monthlyOutputs.ownerConsultantId, consultantId))).returning();
  let updated;
  if (data.supportingConsultantIds !== undefined) {
    const deleteSupport = db.delete(consultantDependencies).where(and(eq(consultantDependencies.monthlyOutputId, id), isNull(consultantDependencies.monthlyOutputActivityId)));
    const batchResult = supporters?.length
      ? await db.batch([
          updateQuery,
          deleteSupport,
          db.insert(consultantDependencies).values(supporters.map((providerConsultantId) => ({
            providerConsultantId,
            dependentConsultantId: consultantId,
            monthlyOutputId: id,
            detail: `Supporting monthly deliverable: ${data.name ?? current.name}`,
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

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const identity = await getRequestIdentity();
  if (!identity) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const consultantId = await getConsultantIdForUser(identity.userId);
  if (!consultantId) return NextResponse.json({ error: "Consultant profile is not provisioned" }, { status: 409 });
  const { id } = await params;
  if (!isUuid(id)) return NextResponse.json({ error: "Invalid monthly output id" }, { status: 400 });
  const current = await db.query.monthlyOutputs.findFirst({ where: and(eq(monthlyOutputs.id, id), eq(monthlyOutputs.ownerConsultantId, consultantId)) });
  if (!current) return NextResponse.json({ error: "Monthly output not found" }, { status: 404 });
  if (!isMonthlyOutputPeriodOpen(current.year, current.month)) return NextResponse.json({ error: "This month is closed in East Africa time." }, { status: 409 });
  await db.delete(monthlyOutputs).where(and(eq(monthlyOutputs.id, id), eq(monthlyOutputs.ownerConsultantId, consultantId)));
  return NextResponse.json({ ok: true });
}
