import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { leaveRequests } from "@/db/schema";
import { auth } from "@/lib/auth";

// PATCH /api/leave/:id — advances the two-stage approval chain from concept note §2.1:
//   pending_manager -> (manager decision) -> pending_hr -> (HR decision) -> approved/declined
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const { stage, decision, note, approverId } = await req.json();
  // stage: "manager" | "hr"; decision: "approve" | "decline" | "request_adjustment"

  const patch: Record<string, unknown> =
    stage === "manager"
      ? {
          managerApproverId: approverId,
          managerDecisionAt: new Date(),
          managerNote: note,
          status:
            decision === "approve"
              ? "pending_hr"
              : decision === "decline"
              ? "declined"
              : "adjustment_requested",
        }
      : {
          hrApproverId: approverId,
          hrDecisionAt: new Date(),
          hrNote: note,
          status: decision === "approve" ? "approved" : "declined",
        };

  const [updated] = await db
    .update(leaveRequests)
    .set(patch)
    .where(eq(leaveRequests.id, id))
    .returning();

  return NextResponse.json(updated);
}
