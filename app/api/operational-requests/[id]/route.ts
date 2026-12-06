import { and, eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { operationalRequests } from "@/db/schema";
import { can } from "@/lib/permissions";
import { getConsultantIdForUser, getRequestIdentity } from "@/lib/request-auth";
import { isUuid } from "@/lib/http-validation";
import { consultantIdsForRole, notifyConsultants } from "@/lib/notifications";

const decisionSchema = z.object({
  stage: z.enum(["lead", "finance"]),
  decision: z.enum(["approve", "decline"]),
  note: z.string().trim().max(2000).optional(),
});

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const identity = await getRequestIdentity();
  if (!identity) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const parsed = decisionSchema.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: "Invalid decision", issues: parsed.error.flatten() }, { status: 400 });

  const { stage, decision, note } = parsed.data;
  if (stage === "lead" && !can(identity.role, "operational_requests:approve:first_stage")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  if (stage === "finance" && identity.role !== "admin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const approverId = await getConsultantIdForUser(identity.userId);
  if (!approverId) return NextResponse.json({ error: "Consultant profile is not provisioned" }, { status: 409 });

  const { id } = await params;
  if (!isUuid(id)) return NextResponse.json({ error: "Invalid operational request id" }, { status: 400 });
  const request = await db.query.operationalRequests.findFirst({ where: eq(operationalRequests.id, id) });
  if (!request) return NextResponse.json({ error: "Operational request not found" }, { status: 404 });
  if (request.consultantId === approverId) {
    return NextResponse.json({ error: "You cannot review your own operational request" }, { status: 403 });
  }
  if (stage === "lead" && request.status !== "pending_lead") {
    return NextResponse.json({ error: "This request is not awaiting lead review" }, { status: 409 });
  }
  if (stage === "finance" && request.status !== "pending_finance") {
    return NextResponse.json({ error: "This request is not awaiting finance review" }, { status: 409 });
  }

  const expectedStatus = stage === "lead" ? "pending_lead" : "pending_finance";
  const values = stage === "lead"
    ? {
        leadApproverId: approverId,
        leadDecisionAt: new Date(),
        leadNote: note || null,
        status: decision === "approve" ? "pending_finance" as const : "declined" as const,
      }
    : {
        financeApproverId: approverId,
        financeDecisionAt: new Date(),
        financeNote: note || null,
        status: decision === "approve" ? "approved" as const : "declined" as const,
      };
  const [updated] = await db.update(operationalRequests).set(values)
    .where(and(eq(operationalRequests.id, id), eq(operationalRequests.status, expectedStatus)))
    .returning();
  if (!updated) return NextResponse.json({ error: "This request was already reviewed" }, { status: 409 });
  if (stage === "lead" && decision === "approve") {
    await notifyConsultants({ recipientIds: await consultantIdsForRole("admin"), actorId: approverId, kind: "operational_review", title: "Operational request needs finance review", body: request.purpose, href: "/dashboard/requests" });
    await notifyConsultants({ recipientIds: [request.consultantId], actorId: approverId, kind: "operational_update", title: "Operational request advanced", body: "Your request passed lead review and is awaiting finance review.", href: "/consultants?view=dashboard" });
  } else {
    await notifyConsultants({ recipientIds: [request.consultantId], actorId: approverId, kind: "operational_update", title: "Operational request updated", body: decision === "decline" ? "Your operational request was declined." : "Your operational request was approved.", href: "/consultants?view=dashboard" });
  }
  return NextResponse.json(updated);
}
