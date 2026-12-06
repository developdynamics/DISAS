import { and, desc, eq, isNull, sql } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { notifications } from "@/db/schema";
import { getConsultantIdForUser, getRequestIdentity } from "@/lib/request-auth";

const updateSchema = z.object({ id: z.string().uuid().optional(), markAllRead: z.boolean().optional() })
  .refine((value) => Boolean(value.id) !== Boolean(value.markAllRead), "Choose one notification or mark all as read.");

export async function GET() {
  const identity = await getRequestIdentity();
  if (!identity) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const consultantId = await getConsultantIdForUser(identity.userId);
  if (!consultantId) return NextResponse.json({ error: "Consultant profile is not provisioned" }, { status: 409 });
  const [rows, unread] = await Promise.all([
    db.query.notifications.findMany({ where: eq(notifications.recipientConsultantId, consultantId), orderBy: [desc(notifications.createdAt)], limit: 50 }),
    db.select({ count: sql<number>`count(*)::int` }).from(notifications).where(and(eq(notifications.recipientConsultantId, consultantId), isNull(notifications.readAt))),
  ]);
  return NextResponse.json({ items: rows, unreadCount: unread[0]?.count ?? 0 });
}

export async function PATCH(req: NextRequest) {
  const identity = await getRequestIdentity();
  if (!identity) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const consultantId = await getConsultantIdForUser(identity.userId);
  if (!consultantId) return NextResponse.json({ error: "Consultant profile is not provisioned" }, { status: 409 });
  const parsed = updateSchema.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: "Invalid notification update", issues: parsed.error.flatten() }, { status: 400 });
  if (parsed.data.markAllRead) {
    await db.update(notifications).set({ readAt: new Date() }).where(and(eq(notifications.recipientConsultantId, consultantId), isNull(notifications.readAt)));
  } else {
    await db.update(notifications).set({ readAt: new Date() }).where(and(eq(notifications.id, parsed.data.id!), eq(notifications.recipientConsultantId, consultantId)));
  }
  return NextResponse.json({ ok: true });
}
