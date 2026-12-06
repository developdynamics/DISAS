import { desc, eq, inArray, or } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { consultants, leaveRequests, users } from "@/db/schema";
import { can } from "@/lib/permissions";
import { getConsultantIdForUser, getRequestIdentity } from "@/lib/request-auth";
import { notifyConsultants } from "@/lib/notifications";

const leaveRequestSchema = z.object({
  leaveType: z.enum(["annual", "sick", "compassionate", "study", "unpaid", "off_day", "other"]),
  startDate: z.string().date(),
  endDate: z.string().date(),
  workloadSupportNote: z.string().trim().max(2000).optional(),
  managerRecipientId: z.string().uuid(),
  hrRecipientId: z.string().uuid(),
}).superRefine((value, ctx) => {
  if (value.endDate < value.startDate) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["endDate"], message: "End date must be on or after start date." });
  }
});

export async function GET() {
  const identity = await getRequestIdentity();
  if (!identity) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const consultantId = await getConsultantIdForUser(identity.userId);
  if (!consultantId) return NextResponse.json({ error: "Consultant profile is not provisioned" }, { status: 409 });

  const visible = await db.query.leaveRequests.findMany({
    where: or(
      eq(leaveRequests.consultantId, consultantId),
      eq(leaveRequests.managerRecipientId, consultantId),
      eq(leaveRequests.hrRecipientId, consultantId),
    ),
    orderBy: [desc(leaveRequests.createdAt)],
  });
  return NextResponse.json(visible.map((request) => ({
    ...request,
    reviewStage: request.consultantId === consultantId ? null
      : identity.role === "manager" && request.managerRecipientId === consultantId && request.status === "pending_manager" ? "manager"
        : identity.role === "admin" && request.hrRecipientId === consultantId && request.status === "pending_hr" ? "hr"
          : null,
  })));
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

  const reviewers = await db.select({ id: consultants.id, role: users.role })
    .from(consultants)
    .innerJoin(users, eq(consultants.userId, users.id))
    .where(inArray(consultants.id, [parsed.data.managerRecipientId, parsed.data.hrRecipientId]));
  const manager = reviewers.find((reviewer) => reviewer.id === parsed.data.managerRecipientId);
  const hr = reviewers.find((reviewer) => reviewer.id === parsed.data.hrRecipientId);
  if (manager?.role !== "manager" || hr?.role !== "admin" || manager.id === consultantId || hr.id === consultantId) {
    return NextResponse.json({ error: "Choose an existing manager and admin to receive this request." }, { status: 400 });
  }

  const [created] = await db.insert(leaveRequests).values({
    consultantId,
    managerRecipientId: parsed.data.managerRecipientId,
    hrRecipientId: parsed.data.hrRecipientId,
    leaveType: parsed.data.leaveType,
    startDate: new Date(`${parsed.data.startDate}T00:00:00.000Z`),
    endDate: new Date(`${parsed.data.endDate}T00:00:00.000Z`),
    workloadSupportNote: parsed.data.workloadSupportNote || null,
    status: "pending_manager",
  }).returning();

  await notifyConsultants({ recipientIds: [parsed.data.managerRecipientId], actorId: consultantId, kind: "leave_review", title: "Out of Office request needs review", body: "A consultant submitted an Out of Office request.", href: "/dashboard/requests" });

  return NextResponse.json(created, { status: 201 });
}
