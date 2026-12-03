import { asc, eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { consultants, roleAssignments } from "@/db/schema";
import { can } from "@/lib/permissions";
import { getConsultantIdForUser, getRequestIdentity } from "@/lib/request-auth";

const idSchema = z.string().uuid();
const roleAssignmentSchema = z.object({
  title: z.string().trim().min(2).max(200),
  responsibilities: z.string().trim().max(5000).nullable().optional(),
  startDate: z.string().date(),
  endDate: z.string().date().nullable().optional(),
}).superRefine((value, ctx) => {
  if (value.endDate && value.endDate < value.startDate) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["endDate"], message: "End date must be on or after the start date." });
  }
});

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const identity = await getRequestIdentity();
  if (!identity) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  if (!idSchema.safeParse(id).success) return NextResponse.json({ error: "Invalid consultant id" }, { status: 400 });
  const ownConsultantId = identity.role === "consultant"
    ? await getConsultantIdForUser(identity.userId)
    : null;
  if (identity.role === "consultant" && ownConsultantId !== id) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  if (!can(identity.role, "consultants:read")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  return NextResponse.json(await db.query.roleAssignments.findMany({
    where: eq(roleAssignments.consultantId, id),
    orderBy: [asc(roleAssignments.startDate)],
  }));
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const identity = await getRequestIdentity();
  if (!identity) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const ownConsultantId = can(identity.role, "consultants:write:self")
    ? await getConsultantIdForUser(identity.userId)
    : null;
  if (!can(identity.role, "consultants:write") && ownConsultantId !== id) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const parsed = roleAssignmentSchema.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: "Invalid role assignment", issues: parsed.error.flatten() }, { status: 400 });

  if (!idSchema.safeParse(id).success) return NextResponse.json({ error: "Invalid consultant id" }, { status: 400 });
  const consultant = await db.query.consultants.findFirst({ columns: { id: true }, where: eq(consultants.id, id) });
  if (!consultant) return NextResponse.json({ error: "Consultant not found" }, { status: 404 });

  const [created] = await db.insert(roleAssignments).values({
    consultantId: id,
    title: parsed.data.title,
    responsibilities: parsed.data.responsibilities,
    startDate: new Date(`${parsed.data.startDate}T00:00:00.000Z`),
    endDate: parsed.data.endDate ? new Date(`${parsed.data.endDate}T00:00:00.000Z`) : null,
  }).returning();
  return NextResponse.json(created, { status: 201 });
}
