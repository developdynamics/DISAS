import { and, eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { leaveRequests } from "@/db/schema";
import { can } from "@/lib/permissions";
import { getConsultantIdForUser, getRequestIdentity } from "@/lib/request-auth";
import { isUuid } from "@/lib/http-validation";
import { notifyConsultants } from "@/lib/notifications";

const decisionSchema = z.object({
  action: z.literal("review").optional(),
  stage: z.enum(["manager", "hr"]),
  decision: z.enum(["approve", "decline", "request_adjustment"]),
  note: z.string().trim().max(2000).optional(),
});
const resubmitSchema = z.object({
  action: z.literal("resubmit"),
  leaveType: z.enum(["annual", "sick", "compassionate", "study", "unpaid", "off_day", "other"]),
  startDate: z.string().date(),
  endDate: z.string().date(),
  workloadSupportNote: z.string().trim().max(2000).nullable().optional(),
}).superRefine((value, ctx) => {
  if (value.endDate < value.startDate) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["endDate"], message: "End date must be on or after start date." });
  }
});
const updateSchema = z.union([decisionSchema, resubmitSchema]);

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const identity = await getRequestIdentity();
  if (!identity) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const parsed = updateSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid leave request update", issues: parsed.error.flatten() }, { status: 400 });
  }

  const { id } = await params;
  if (!isUuid(id)) return NextResponse.json({ error: "Invalid leave request id" }, { status: 400 });

  if (parsed.data.action === "resubmit") {
    const consultantId = await getConsultantIdForUser(identity.userId);
    if (!consultantId) return NextResponse.json({ error: "Consultant profile is not provisioned" }, { status: 409 });
    const request = await db.query.leaveRequests.findFirst({ where: eq(leaveRequests.id, id) });
    if (!request) return NextResponse.json({ error: "Leave request not found" }, { status: 404 });
    if (request.consultantId !== consultantId) return NextResponse.json({ error: "You cannot update this leave request" }, { status: 403 });
    if (request.status !== "adjustment_requested") {
      return NextResponse.json({ error: "This request is not awaiting changes" }, { status: 409 });
    }

    const [updated] = await db.update(leaveRequests).set({
      leaveType: parsed.data.leaveType,
      startDate: new Date(`${parsed.data.startDate}T00:00:00.000Z`),
      endDate: new Date(`${parsed.data.endDate}T00:00:00.000Z`),
      workloadSupportNote: parsed.data.workloadSupportNote || null,
      status: "pending_manager",
      managerApproverId: null,
      managerDecisionAt: null,
    }).where(and(
      eq(leaveRequests.id, id),
      eq(leaveRequests.consultantId, consultantId),
      eq(leaveRequests.status, "adjustment_requested"),
    )).returning();
    if (!updated) return NextResponse.json({ error: "This request was already updated" }, { status: 409 });
    await notifyConsultants({ recipientIds: [request.managerRecipientId], actorId: consultantId, kind: "leave_review", title: "Out of Office request resubmitted", body: "A consultant updated a request and sent it back for review.", href: "/dashboard/requests" });
    return NextResponse.json(updated);
  }

  const { stage, decision, note } = parsed.data;
  if (stage === "manager" && !can(identity.role, "leave:approve:first_stage")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  // The schema currently has no HR/leadership capability assignment, so only
  // admins may act as the second-stage approver until that is modelled.
  if (stage === "hr" && identity.role !== "admin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  if (stage === "hr" && decision === "request_adjustment") {
    return NextResponse.json({ error: "HR may approve or decline a request" }, { status: 400 });
  }

  const approverId = await getConsultantIdForUser(identity.userId);
  if (!approverId) return NextResponse.json({ error: "Consultant profile is not provisioned" }, { status: 409 });

  const request = await db.query.leaveRequests.findFirst({ where: eq(leaveRequests.id, id) });
  if (!request) return NextResponse.json({ error: "Leave request not found" }, { status: 404 });
  if (request.consultantId === approverId) {
    return NextResponse.json({ error: "You cannot review your own leave request" }, { status: 403 });
  }

  if (stage === "manager" && request.status !== "pending_manager") {
    return NextResponse.json({ error: "This request is not awaiting manager review" }, { status: 409 });
  }
  if (stage === "manager" && request.managerRecipientId !== approverId) {
    return NextResponse.json({ error: "This request was sent to another manager" }, { status: 403 });
  }
  if (stage === "hr" && request.status !== "pending_hr") {
    return NextResponse.json({ error: "This request is not awaiting HR review" }, { status: 409 });
  }
  if (stage === "hr" && request.hrRecipientId !== approverId) {
    return NextResponse.json({ error: "This request was sent to another admin" }, { status: 403 });
  }

  const expectedStatus = stage === "manager" ? "pending_manager" : "pending_hr";
  const values = stage === "manager"
    ? {
        managerApproverId: approverId,
        managerDecisionAt: new Date(),
        managerNote: note || null,
        status: decision === "approve" ? "pending_hr" as const : decision === "decline" ? "declined" as const : "adjustment_requested" as const,
      }
    : {
        hrApproverId: approverId,
        hrDecisionAt: new Date(),
        hrNote: note || null,
        status: decision === "approve" ? "approved" as const : "declined" as const,
      };

  const [updated] = await db.update(leaveRequests).set(values)
    .where(and(eq(leaveRequests.id, id), eq(leaveRequests.status, expectedStatus)))
    .returning();
  if (!updated) return NextResponse.json({ error: "This request was already reviewed" }, { status: 409 });
  if (stage === "manager" && decision === "approve") {
    await notifyConsultants({ recipientIds: [request.hrRecipientId], actorId: approverId, kind: "leave_review", title: "Out of Office request needs HR review", body: "A manager approved an Out of Office request for the next stage.", href: "/dashboard/requests" });
  } else {
    await notifyConsultants({ recipientIds: [request.consultantId], actorId: approverId, kind: "leave_update", title: "Out of Office request updated", body: decision === "request_adjustment" ? "Your manager requested a change to your request." : `Your request was ${decision === "approve" ? "approved" : "declined"}.`, href: "/consultants?view=dashboard" });
  }
  return NextResponse.json(updated);
}
