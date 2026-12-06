import { and, eq, or } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { consultants, isrTickets, isrMessages, users } from "@/db/schema";
import { getConsultantIdForUser, getRequestIdentity } from "@/lib/request-auth";
import { isUuid } from "@/lib/http-validation";
import { notifyConsultants } from "@/lib/notifications";

const updateSchema = z.object({
  status: z.enum(["in_progress", "resolved", "closed"]).optional(),
}).refine((value) => value.status !== undefined, {
  message: "Provide a status to update.",
});

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const identity = await getRequestIdentity();
  if (!identity) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const consultantId = await getConsultantIdForUser(identity.userId);
  if (!consultantId) return NextResponse.json({ error: "Consultant profile is not provisioned" }, { status: 409 });
  const { id } = await params;
  if (!isUuid(id)) return NextResponse.json({ error: "Invalid ticket id" }, { status: 400 });
  const ticket = await db.query.isrTickets.findFirst({ where: and(
    eq(isrTickets.id, id),
    or(eq(isrTickets.requesterId, consultantId), eq(isrTickets.assignedToId, consultantId)),
  ) });
  if (!ticket) return NextResponse.json({ error: "Ticket not found" }, { status: 404 });
  const messages = await db.select({
    id: isrMessages.id,
    ticketId: isrMessages.ticketId,
    authorConsultantId: isrMessages.authorConsultantId,
    authorName: users.name,
    body: isrMessages.body,
    createdAt: isrMessages.createdAt,
  }).from(isrMessages)
    .innerJoin(consultants, eq(isrMessages.authorConsultantId, consultants.id))
    .innerJoin(users, eq(consultants.userId, users.id))
    .where(eq(isrMessages.ticketId, id))
    .orderBy(isrMessages.createdAt);
  return NextResponse.json({ ...ticket, messages });
}

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const identity = await getRequestIdentity();
  if (!identity) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const consultantId = await getConsultantIdForUser(identity.userId);
  if (!consultantId) return NextResponse.json({ error: "Consultant profile is not provisioned" }, { status: 409 });

  const parsed = updateSchema.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: "Invalid ticket update", issues: parsed.error.flatten() }, { status: 400 });
  const { id } = await params;
  if (!isUuid(id)) return NextResponse.json({ error: "Invalid ticket id" }, { status: 400 });
  const ticket = await db.query.isrTickets.findFirst({ where: and(eq(isrTickets.id, id), eq(isrTickets.assignedToId, consultantId)) });
  if (!ticket) return NextResponse.json({ error: "Ticket not found" }, { status: 404 });
  const [updated] = await db.update(isrTickets).set({
    ...parsed.data,
    resolvedAt: parsed.data.status === "resolved" || parsed.data.status === "closed" ? new Date() : parsed.data.status ? null : undefined,
  }).where(and(eq(isrTickets.id, id), eq(isrTickets.assignedToId, consultantId))).returning();
  if (!updated) return NextResponse.json({ error: "Ticket is no longer assigned to you" }, { status: 409 });
  await notifyConsultants({ recipientIds: [ticket.requesterId], actorId: consultantId, kind: "isr_update", title: "ISR ticket status updated", body: `${ticket.subject} is now ${parsed.data.status.replaceAll("_", " ")}.`, href: "/gendashboard" });
  return NextResponse.json(updated);
}
