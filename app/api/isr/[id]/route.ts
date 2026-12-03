import { eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { consultants, isrTickets } from "@/db/schema";
import { can } from "@/lib/permissions";
import { getRequestIdentity } from "@/lib/request-auth";
import { isUuid } from "@/lib/http-validation";

const updateSchema = z.object({
  status: z.enum(["open", "in_progress", "resolved", "closed"]).optional(),
  assignedToId: z.string().uuid().nullable().optional(),
}).refine((value) => value.status !== undefined || value.assignedToId !== undefined, {
  message: "Provide a status or assignee to update.",
});

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const identity = await getRequestIdentity();
  if (!identity) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!can(identity.role, "isr:manage")) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const parsed = updateSchema.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: "Invalid ticket update", issues: parsed.error.flatten() }, { status: 400 });
  const { id } = await params;
  if (!isUuid(id)) return NextResponse.json({ error: "Invalid ticket id" }, { status: 400 });
  const ticket = await db.query.isrTickets.findFirst({ where: eq(isrTickets.id, id) });
  if (!ticket) return NextResponse.json({ error: "Ticket not found" }, { status: 404 });
  if (parsed.data.assignedToId) {
    const assignee = await db.query.consultants.findFirst({
      columns: { id: true },
      where: eq(consultants.id, parsed.data.assignedToId),
    });
    if (!assignee) return NextResponse.json({ error: "Selected lynchpin was not found" }, { status: 400 });
  }

  const [updated] = await db.update(isrTickets).set({
    ...parsed.data,
    resolvedAt: parsed.data.status === "resolved" || parsed.data.status === "closed" ? new Date() : parsed.data.status ? null : undefined,
  }).where(eq(isrTickets.id, id)).returning();
  return NextResponse.json(updated);
}
