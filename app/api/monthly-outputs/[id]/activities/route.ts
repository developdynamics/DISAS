import { and, asc, eq, inArray } from "drizzle-orm";
import { randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { consultantDependencies, consultants, monthlyOutputActivities, monthlyOutputs } from "@/db/schema";
import { isMonthlyOutputPeriodOpen } from "@/lib/monthly-output-period";
import { getConsultantIdForUser, getRequestIdentity } from "@/lib/request-auth";
import { isUuid } from "@/lib/http-validation";

const activitySchema = z.object({
  week: z.number().int().min(1).max(4),
  name: z.string().trim().min(2).max(300),
  assignedConsultantId: z.string().uuid().nullable().optional(),
  supportingConsultantIds: z.array(z.string().uuid()).max(30).default([]),
});

async function loadOutput(id: string, consultantId: string) {
  return db.query.monthlyOutputs.findFirst({ where: and(eq(monthlyOutputs.id, id), eq(monthlyOutputs.ownerConsultantId, consultantId)) });
}

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const identity = await getRequestIdentity();
  if (!identity) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const consultantId = await getConsultantIdForUser(identity.userId);
  if (!consultantId) return NextResponse.json({ error: "Consultant profile is not provisioned" }, { status: 409 });
  const { id } = await params;
  if (!isUuid(id) || !await loadOutput(id, consultantId)) return NextResponse.json({ error: "Monthly output not found" }, { status: 404 });
  const rows = await db.query.monthlyOutputActivities.findMany({ where: eq(monthlyOutputActivities.monthlyOutputId, id), orderBy: [asc(monthlyOutputActivities.week), asc(monthlyOutputActivities.createdAt)] });
  return NextResponse.json(rows);
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const identity = await getRequestIdentity();
  if (!identity) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const consultantId = await getConsultantIdForUser(identity.userId);
  if (!consultantId) return NextResponse.json({ error: "Consultant profile is not provisioned" }, { status: 409 });
  const parsed = activitySchema.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: "Invalid activity", issues: parsed.error.flatten() }, { status: 400 });
  const { id } = await params;
  if (!isUuid(id)) return NextResponse.json({ error: "Invalid monthly output id" }, { status: 400 });
  const output = await loadOutput(id, consultantId);
  if (!output) return NextResponse.json({ error: "Monthly output not found" }, { status: 404 });
  if (!isMonthlyOutputPeriodOpen(output.year, output.month)) return NextResponse.json({ error: "This month is closed in East Africa time." }, { status: 409 });
  if (new Set(parsed.data.supportingConsultantIds).size !== parsed.data.supportingConsultantIds.length) return NextResponse.json({ error: "Each supporting person can only be selected once." }, { status: 400 });
  const supportIds = parsed.data.supportingConsultantIds.filter((item) => item !== consultantId);
  const peopleIds = [parsed.data.assignedConsultantId, ...supportIds].filter((item): item is string => Boolean(item));
  if (peopleIds.length) {
    const people = await db.select({ id: consultants.id }).from(consultants).where(inArray(consultants.id, peopleIds));
    if (people.length !== new Set(peopleIds).size) return NextResponse.json({ error: "A selected person was not found." }, { status: 400 });
  }
  const activityId = randomUUID();
  const activityInsert = db.insert(monthlyOutputActivities).values({
    id: activityId,
    monthlyOutputId: id,
    week: parsed.data.week,
    name: parsed.data.name,
    assignedConsultantId: parsed.data.assignedConsultantId ?? null,
  }).returning();
  const result = supportIds.length
    ? await db.batch([
        activityInsert,
        db.insert(consultantDependencies).values(supportIds.map((providerConsultantId) => ({
          providerConsultantId,
          dependentConsultantId: parsed.data.assignedConsultantId ?? consultantId,
          monthlyOutputId: id,
          monthlyOutputActivityId: activityId,
          detail: `Supporting activity: ${parsed.data.name}`,
          risk: "medium" as const,
        }))),
      ])
    : await db.batch([activityInsert]);
  const created = result[0][0];
  return NextResponse.json(created, { status: 201 });
}
