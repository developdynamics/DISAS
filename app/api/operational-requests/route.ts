import { desc, eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { operationalRequests } from "@/db/schema";
import { can } from "@/lib/permissions";
import { canReadOutput } from "@/lib/output-access";
import { getConsultantIdForUser, getRequestIdentity } from "@/lib/request-auth";
import { consultantIdsForRole, notifyConsultants } from "@/lib/notifications";

const requestSchema = z.object({
  type: z.enum(["procurement", "travel", "field_activity", "logistics"]),
  purpose: z.string().trim().min(3).max(3000),
  budgetEstimate: z.number().finite().nonnegative(),
  budgetCurrency: z.enum(["KES", "USD", "TZS", "UGX", "RWF", "ETB"]),
  timeFrameStart: z.string().date(),
  timeFrameEnd: z.string().date(),
  location: z.string().trim().min(2).max(300),
  budgetNotes: z.string().trim().max(2000).optional(),
  outputId: z.string().uuid().optional(),
}).superRefine((value, ctx) => {
  if (value.timeFrameEnd < value.timeFrameStart) ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["timeFrameEnd"], message: "End date must be on or after the start date." });
});

export async function GET() {
  const identity = await getRequestIdentity();
  if (!identity) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  if (can(identity.role, "operational_requests:read")) {
    return NextResponse.json(await db.query.operationalRequests.findMany({ orderBy: [desc(operationalRequests.createdAt)] }));
  }
  if (!can(identity.role, "operational_requests:read:self")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const consultantId = await getConsultantIdForUser(identity.userId);
  if (!consultantId) return NextResponse.json({ error: "Consultant profile is not provisioned" }, { status: 409 });
  const own = await db.query.operationalRequests.findMany({
    where: eq(operationalRequests.consultantId, consultantId),
    orderBy: [desc(operationalRequests.createdAt)],
  });
  return NextResponse.json(own);
}

export async function POST(req: NextRequest) {
  const identity = await getRequestIdentity();
  if (!identity) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!can(identity.role, "operational_requests:request")) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const parsed = requestSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid operational request", issues: parsed.error.flatten() }, { status: 400 });
  }
  const consultantId = await getConsultantIdForUser(identity.userId);
  if (!consultantId) return NextResponse.json({ error: "Consultant profile is not provisioned" }, { status: 409 });
  if (parsed.data.outputId && !(await canReadOutput(identity, parsed.data.outputId))) {
    return NextResponse.json({ error: "You cannot link a request to that workstream" }, { status: 403 });
  }

  const [created] = await db.insert(operationalRequests).values({
    consultantId,
    ...parsed.data,
    timeFrameStart: new Date(`${parsed.data.timeFrameStart}T00:00:00.000Z`),
    timeFrameEnd: new Date(`${parsed.data.timeFrameEnd}T00:00:00.000Z`),
    status: "pending_lead",
  }).returning();
  const [managerIds, adminIds] = await Promise.all([consultantIdsForRole("manager"), consultantIdsForRole("admin")]);
  const reviewerIds = [...managerIds, ...adminIds];
  await notifyConsultants({ recipientIds: reviewerIds, actorId: consultantId, kind: "operational_review", title: "Operational request needs lead review", body: parsed.data.purpose, href: "/dashboard/requests" });
  return NextResponse.json(created, { status: 201 });
}
