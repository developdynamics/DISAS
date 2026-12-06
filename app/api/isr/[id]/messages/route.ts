import { and, eq, or } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { isrMessages, isrTickets } from "@/db/schema";
import { getConsultantIdForUser, getRequestIdentity } from "@/lib/request-auth";
import { isUuid } from "@/lib/http-validation";
import { notifyConsultants } from "@/lib/notifications";

const messageSchema = z.object({ body: z.string().trim().min(1).max(4000) });

async function getVisibleTicket(ticketId: string, consultantId: string) {
  return db.query.isrTickets.findFirst({ where: and(
    eq(isrTickets.id, ticketId),
    or(eq(isrTickets.requesterId, consultantId), eq(isrTickets.assignedToId, consultantId)),
  ) });
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const identity = await getRequestIdentity();
  if (!identity) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const consultantId = await getConsultantIdForUser(identity.userId);
  if (!consultantId) return NextResponse.json({ error: "Consultant profile is not provisioned" }, { status: 409 });
  const { id } = await params;
  if (!isUuid(id)) return NextResponse.json({ error: "Invalid ticket id" }, { status: 400 });
  const ticket = await getVisibleTicket(id, consultantId);
  if (!ticket) return NextResponse.json({ error: "Ticket not found" }, { status: 404 });
  const parsed = messageSchema.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: "Invalid message", issues: parsed.error.flatten() }, { status: 400 });
  const [message] = await db.insert(isrMessages).values({
    ticketId: id,
    authorConsultantId: consultantId,
    body: parsed.data.body,
  }).returning();
  const counterpartId = ticket.requesterId === consultantId ? ticket.assignedToId : ticket.requesterId;
  await notifyConsultants({ recipientIds: [counterpartId], actorId: consultantId, kind: "isr_message", title: "New message on an ISR ticket", body: ticket.subject, href: "/gendashboard" });
  return NextResponse.json(message, { status: 201 });
}
