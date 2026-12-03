import { desc, eq, or } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { consultants, isrTickets } from "@/db/schema";
import { can } from "@/lib/permissions";
import { getConsultantIdForUser, getRequestIdentity } from "@/lib/request-auth";

const ticketSchema = z.object({
  subject: z.string().trim().min(3).max(300),
  description: z.string().trim().min(3).max(5000),
  category: z.string().trim().max(100).optional(),
  assignedToId: z.string().uuid().nullable().optional(),
});

export async function GET() {
  const identity = await getRequestIdentity();
  if (!identity) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (can(identity.role, "isr:read")) {
    return NextResponse.json(await db.query.isrTickets.findMany({ orderBy: [desc(isrTickets.createdAt)] }));
  }
  if (!can(identity.role, "isr:read:self")) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const consultantId = await getConsultantIdForUser(identity.userId);
  if (!consultantId) return NextResponse.json({ error: "Consultant profile is not provisioned" }, { status: 409 });
  const own = await db.query.isrTickets.findMany({
    where: or(eq(isrTickets.requesterId, consultantId), eq(isrTickets.assignedToId, consultantId)),
    orderBy: [desc(isrTickets.createdAt)],
  });
  return NextResponse.json(own);
}

export async function POST(req: NextRequest) {
  const identity = await getRequestIdentity();
  if (!identity) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!can(identity.role, "isr:request")) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const parsed = ticketSchema.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: "Invalid service request", issues: parsed.error.flatten() }, { status: 400 });
  const requesterId = await getConsultantIdForUser(identity.userId);
  if (!requesterId) return NextResponse.json({ error: "Consultant profile is not provisioned" }, { status: 409 });

  if (parsed.data.assignedToId) {
    const assignee = await db.query.consultants.findFirst({
      columns: { id: true },
      where: eq(consultants.id, parsed.data.assignedToId),
    });
    if (!assignee) return NextResponse.json({ error: "Selected lynchpin was not found" }, { status: 400 });
  }

  const [created] = await db.insert(isrTickets).values({
    requesterId,
    ...parsed.data,
    assignedToId: parsed.data.assignedToId ?? null,
  }).returning();
  return NextResponse.json(created, { status: 201 });
}
