import { desc, eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { loeAllocations } from "@/db/schema";
import { can } from "@/lib/permissions";
import { getConsultantIdForUser, getRequestIdentity } from "@/lib/request-auth";

const dateSchema = z.string().date();
const allocationSchema = z.object({
  consultantId: z.string().uuid(),
  outputId: z.string().uuid(),
  allocatedHoursPerWeek: z.number().finite().positive().max(80),
  startDate: dateSchema,
  endDate: dateSchema.nullable().optional(),
}).superRefine((value, ctx) => {
  if (value.endDate && value.endDate < value.startDate) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["endDate"], message: "End date must be on or after start date." });
  }
});

export async function GET() {
  const identity = await getRequestIdentity();
  if (!identity) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (can(identity.role, "loe:read")) {
    return NextResponse.json(await db.query.loeAllocations.findMany({ orderBy: [desc(loeAllocations.startDate)] }));
  }
  if (!can(identity.role, "loe:read:self")) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const consultantId = await getConsultantIdForUser(identity.userId);
  if (!consultantId) return NextResponse.json({ error: "Consultant profile is not provisioned" }, { status: 409 });
  return NextResponse.json(await db.query.loeAllocations.findMany({
    where: eq(loeAllocations.consultantId, consultantId),
    orderBy: [desc(loeAllocations.startDate)],
  }));
}

export async function POST(req: NextRequest) {
  const identity = await getRequestIdentity();
  if (!identity) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!can(identity.role, "loe:write")) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const parsed = allocationSchema.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: "Invalid allocation", issues: parsed.error.flatten() }, { status: 400 });
  const [created] = await db.insert(loeAllocations).values({
    ...parsed.data,
    startDate: new Date(parsed.data.startDate),
    endDate: parsed.data.endDate ? new Date(parsed.data.endDate) : null,
  }).returning();
  return NextResponse.json(created, { status: 201 });
}
