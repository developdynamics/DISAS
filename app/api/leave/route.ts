import { desc, eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { leaveRequests } from "@/db/schema";
import { can } from "@/lib/permissions";
import { getConsultantIdForUser, getRequestIdentity } from "@/lib/request-auth";

const leaveRequestSchema = z.object({
  leaveType: z.enum(["annual", "sick", "compassionate", "study", "unpaid", "off_day", "other"]),
  startDate: z.string().date(),
  endDate: z.string().date(),
  workloadSupportNote: z.string().trim().max(2000).optional(),
}).superRefine((value, ctx) => {
  if (value.endDate < value.startDate) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["endDate"], message: "End date must be on or after start date." });
  }
});

export async function GET() {
  const identity = await getRequestIdentity();
  if (!identity) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  if (can(identity.role, "leave:read")) {
    const all = await db.query.leaveRequests.findMany({ orderBy: [desc(leaveRequests.createdAt)] });
    return NextResponse.json(all);
  }

  if (!can(identity.role, "leave:read:self")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const consultantId = await getConsultantIdForUser(identity.userId);
  if (!consultantId) return NextResponse.json({ error: "Consultant profile is not provisioned" }, { status: 409 });

  const own = await db.query.leaveRequests.findMany({
    where: eq(leaveRequests.consultantId, consultantId),
    orderBy: [desc(leaveRequests.createdAt)],
  });
  return NextResponse.json(own);
}

export async function POST(req: NextRequest) {
  const identity = await getRequestIdentity();
  if (!identity) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!can(identity.role, "leave:request")) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const parsed = leaveRequestSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid leave request", issues: parsed.error.flatten() }, { status: 400 });
  }

  const consultantId = await getConsultantIdForUser(identity.userId);
  if (!consultantId) return NextResponse.json({ error: "Consultant profile is not provisioned" }, { status: 409 });

  const [created] = await db.insert(leaveRequests).values({
    consultantId,
    leaveType: parsed.data.leaveType,
    startDate: new Date(`${parsed.data.startDate}T00:00:00.000Z`),
    endDate: new Date(`${parsed.data.endDate}T00:00:00.000Z`),
    workloadSupportNote: parsed.data.workloadSupportNote || null,
    status: "pending_manager",
  }).returning();

  return NextResponse.json(created, { status: 201 });
}
