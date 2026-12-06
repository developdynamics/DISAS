import { and, desc, eq, inArray } from "drizzle-orm";
import { randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { clientProjects, consultantDependencies, consultants, internalFunctions, monthlyOutputActivities, monthlyOutputs, portfolios } from "@/db/schema";
import { getEastAfricaPeriod, isMonthlyOutputPeriodOpen } from "@/lib/monthly-output-period";
import { getConsultantIdForUser, getRequestIdentity } from "@/lib/request-auth";

const outputSchema = z.object({
  year: z.number().int().min(2000).max(2200),
  month: z.number().int().min(1).max(12),
  domain: z.enum(["pillar", "client", "internal_ops"]),
  portfolioId: z.string().uuid().nullable().optional(),
  clientProjectId: z.string().uuid().nullable().optional(),
  internalFunctionId: z.string().uuid().nullable().optional(),
  name: z.string().trim().min(2).max(300),
  status: z.enum(["not_started", "in_progress", "completed", "delayed", "cancelled"]).default("not_started"),
  supportingConsultantIds: z.array(z.string().uuid()).max(30).default([]),
}).superRefine((value, ctx) => {
  const key = value.domain === "pillar" ? "portfolioId" : value.domain === "client" ? "clientProjectId" : "internalFunctionId";
  const links = [value.portfolioId, value.clientProjectId, value.internalFunctionId].filter(Boolean);
  if (links.length !== 1 || !value[key]) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: [key], message: "Choose one matching alignment option." });
  }
  if (new Set(value.supportingConsultantIds).size !== value.supportingConsultantIds.length) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["supportingConsultantIds"], message: "Each supporting person can only be selected once." });
  }
});

async function validateAlignment(value: z.infer<typeof outputSchema>) {
  if (value.domain === "pillar" && value.portfolioId) {
    return Boolean(await db.query.portfolios.findFirst({ columns: { id: true }, where: eq(portfolios.id, value.portfolioId) }));
  }
  if (value.domain === "client" && value.clientProjectId) {
    return Boolean(await db.query.clientProjects.findFirst({ columns: { id: true }, where: eq(clientProjects.id, value.clientProjectId) }));
  }
  if (value.domain === "internal_ops" && value.internalFunctionId) {
    return Boolean(await db.query.internalFunctions.findFirst({ columns: { id: true }, where: eq(internalFunctions.id, value.internalFunctionId) }));
  }
  return false;
}

export async function GET(req: NextRequest) {
  const identity = await getRequestIdentity();
  if (!identity) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const ownerConsultantId = await getConsultantIdForUser(identity.userId);
  if (!ownerConsultantId) return NextResponse.json({ error: "Consultant profile is not provisioned" }, { status: 409 });

  const requestedYear = req.nextUrl.searchParams.get("year");
  const requestedMonth = req.nextUrl.searchParams.get("month");
  if ((requestedYear && !requestedMonth) || (!requestedYear && requestedMonth)) {
    return NextResponse.json({ error: "Provide both year and month." }, { status: 400 });
  }
  const period = requestedYear && requestedMonth
    ? { year: Number(requestedYear), month: Number(requestedMonth) }
    : getEastAfricaPeriod();
  if (!Number.isInteger(period.year) || period.year < 2000 || period.year > 2200 || !Number.isInteger(period.month) || period.month < 1 || period.month > 12) {
    return NextResponse.json({ error: "Invalid month or year." }, { status: 400 });
  }

  const rows = await db.query.monthlyOutputs.findMany({
    where: and(eq(monthlyOutputs.ownerConsultantId, ownerConsultantId), eq(monthlyOutputs.year, period.year), eq(monthlyOutputs.month, period.month)),
    orderBy: [desc(monthlyOutputs.createdAt)],
  });
  if (!rows.length) return NextResponse.json({ year: period.year, month: period.month, canEdit: isMonthlyOutputPeriodOpen(period.year, period.month), items: [] });
  const ids = rows.map((row) => row.id);
  const [activities, dependencies] = await Promise.all([
    db.query.monthlyOutputActivities.findMany({ where: inArray(monthlyOutputActivities.monthlyOutputId, ids), orderBy: [monthlyOutputActivities.week, monthlyOutputActivities.createdAt] }),
    db.query.consultantDependencies.findMany({ where: inArray(consultantDependencies.monthlyOutputId, ids) }),
  ]);
  const activityById = new Map<string, typeof activities>();
  activities.forEach((activity) => activityById.set(activity.monthlyOutputId, [...(activityById.get(activity.monthlyOutputId) ?? []), activity]));
  const outputSupporters = new Map<string, string[]>();
  const activitySupporters = new Map<string, string[]>();
  dependencies.forEach((dependency) => {
    if (dependency.monthlyOutputActivityId) {
      activitySupporters.set(dependency.monthlyOutputActivityId, [...(activitySupporters.get(dependency.monthlyOutputActivityId) ?? []), dependency.providerConsultantId]);
    } else if (dependency.monthlyOutputId) {
      outputSupporters.set(dependency.monthlyOutputId, [...(outputSupporters.get(dependency.monthlyOutputId) ?? []), dependency.providerConsultantId]);
    }
  });
  return NextResponse.json({
    year: period.year,
    month: period.month,
    canEdit: isMonthlyOutputPeriodOpen(period.year, period.month),
    items: rows.map((row) => ({
      ...row,
      supportingConsultantIds: outputSupporters.get(row.id) ?? [],
      activities: (activityById.get(row.id) ?? []).map((activity) => ({
        ...activity,
        supportingConsultantIds: activitySupporters.get(activity.id) ?? [],
      })),
    })),
  });
}

export async function POST(req: NextRequest) {
  const identity = await getRequestIdentity();
  if (!identity) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const ownerConsultantId = await getConsultantIdForUser(identity.userId);
  if (!ownerConsultantId) return NextResponse.json({ error: "Consultant profile is not provisioned" }, { status: 409 });
  const parsed = outputSchema.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: "Invalid monthly output", issues: parsed.error.flatten() }, { status: 400 });
  const value = parsed.data;
  if (!isMonthlyOutputPeriodOpen(value.year, value.month)) {
    return NextResponse.json({ error: "Monthly deliverables can only be changed during the current month in East Africa time." }, { status: 409 });
  }
  if (!await validateAlignment(value)) return NextResponse.json({ error: "The selected alignment option was not found." }, { status: 400 });
  const supportingIds = value.supportingConsultantIds.filter((id) => id !== ownerConsultantId);
  if (supportingIds.length) {
    const found = await db.select({ id: consultants.id }).from(consultants).where(inArray(consultants.id, supportingIds));
    if (found.length !== supportingIds.length) return NextResponse.json({ error: "A selected supporting person was not found." }, { status: 400 });
  }

  const outputId = randomUUID();
  const outputInsert = db.insert(monthlyOutputs).values({
    id: outputId,
    ownerConsultantId,
    year: value.year,
    month: value.month,
    domain: value.domain,
    portfolioId: value.domain === "pillar" ? value.portfolioId ?? null : null,
    clientProjectId: value.domain === "client" ? value.clientProjectId ?? null : null,
    internalFunctionId: value.domain === "internal_ops" ? value.internalFunctionId ?? null : null,
    name: value.name,
    status: value.status,
  }).returning();
  const result = supportingIds.length
    ? await db.batch([
        outputInsert,
        db.insert(consultantDependencies).values(supportingIds.map((providerConsultantId) => ({
          providerConsultantId,
          dependentConsultantId: ownerConsultantId,
          monthlyOutputId: outputId,
          detail: `Supporting monthly deliverable: ${value.name}`,
          risk: "medium" as const,
        }))),
      ])
    : await db.batch([outputInsert]);
  const created = result[0][0];
  return NextResponse.json(created, { status: 201 });
}
