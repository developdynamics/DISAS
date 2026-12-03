import { desc, eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { operationalRequests } from "@/db/schema";
import { can } from "@/lib/permissions";
import { canReadOutput } from "@/lib/output-access";
import { getConsultantIdForUser, getRequestIdentity } from "@/lib/request-auth";

const requestSchema = z.object({
  type: z.enum(["procurement", "travel", "field_activity", "logistics"]),
  purpose: z.string().trim().min(3).max(3000),
  budgetEstimate: z.number().finite().nonnegative(),
  outputId: z.string().uuid().optional(),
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
    status: "pending_lead",
  }).returning();
  return NextResponse.json(created, { status: 201 });
}
