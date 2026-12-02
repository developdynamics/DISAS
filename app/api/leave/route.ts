import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { leaveRequests } from "@/db/schema";
import { auth } from "@/lib/auth";

// POST /api/leave — Requestor submits a leave request (concept note §2.1, step 1).
// Starts in "pending_manager"; system logs it automatically with a created_at timestamp.
export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json();
  const [created] = await db
    .insert(leaveRequests)
    .values({
      consultantId: body.consultantId,
      leaveType: body.leaveType,
      startDate: body.startDate,
      endDate: body.endDate,
      workloadSupportNote: body.workloadSupportNote,
      status: "pending_manager",
    })
    .returning();

  // TODO(Sept build): conflict detection against workload overlay + peak periods,
  // then notify the line manager via Resend.
  return NextResponse.json(created, { status: 201 });
}
