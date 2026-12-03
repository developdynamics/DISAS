import { eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { activities, outputs } from "@/db/schema";
import { can } from "@/lib/permissions";
import { canReadOutput } from "@/lib/output-access";
import { recalculateOutputScore } from "@/lib/recalculate-output-score";
import { getRequestIdentity } from "@/lib/request-auth";
import { isUuid } from "@/lib/http-validation";

const activitySchema = z.object({
  name: z.string().trim().min(2).max(300),
  status: z.enum(["not_started", "in_progress", "completed", "delayed", "cancelled"]).default("not_started"),
  assignedConsultantId: z.string().uuid().nullable().optional(),
  dueDate: z.string().date().nullable().optional(),
});

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const identity = await getRequestIdentity();
  if (!identity) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;
  if (!isUuid(id)) return NextResponse.json({ error: "Invalid workstream id" }, { status: 400 });
  if (!await canReadOutput(identity, id)) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const rows = await db.query.activities.findMany({ where: eq(activities.outputId, id) });
  return NextResponse.json(rows);
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const identity = await getRequestIdentity();
  if (!identity) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!can(identity.role, "outputs:write")) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const parsed = activitySchema.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: "Invalid activity", issues: parsed.error.flatten() }, { status: 400 });

  const { id } = await params;
  if (!isUuid(id)) return NextResponse.json({ error: "Invalid workstream id" }, { status: 400 });
  const output = await db.query.outputs.findFirst({ columns: { id: true }, where: eq(outputs.id, id) });
  if (!output) return NextResponse.json({ error: "Workstream not found" }, { status: 404 });
  const [created] = await db.insert(activities).values({
    outputId: id,
    ...parsed.data,
    dueDate: parsed.data.dueDate ? new Date(parsed.data.dueDate) : null,
  }).returning();
  await recalculateOutputScore(id);
  return NextResponse.json(created, { status: 201 });
}
