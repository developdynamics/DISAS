import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { consultants } from "@/db/schema";
import { can } from "@/lib/permissions";
import { getConsultantIdForUser, getRequestIdentity } from "@/lib/request-auth";

const createConsultantSchema = z.object({
  userId: z.string().uuid(),
  jobTitle: z.string().trim().min(2).max(200),
  organisationalAlignment: z.string().trim().max(300).nullable().optional(),
  status: z.enum(["active", "on_leave", "unavailable", "offboarded"]).default("active"),
  weeklyCapacityHours: z.number().int().min(1).max(80).default(40),
  bio: z.string().trim().max(5000).nullable().optional(),
});

export async function GET() {
  const identity = await getRequestIdentity();
  if (!identity) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!can(identity.role, "consultants:read")) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  if (identity.role === "consultant") {
    const consultantId = await getConsultantIdForUser(identity.userId);
    if (!consultantId) return NextResponse.json({ error: "Consultant profile is not provisioned" }, { status: 409 });
    const own = await db.query.consultants.findFirst({ where: eq(consultants.id, consultantId) });
    return NextResponse.json(own);
  }

  return NextResponse.json(await db.query.consultants.findMany());
}

export async function POST(req: NextRequest) {
  const identity = await getRequestIdentity();
  if (!identity) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!can(identity.role, "consultants:write")) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const parsed = createConsultantSchema.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: "Invalid consultant", issues: parsed.error.flatten() }, { status: 400 });
  const [created] = await db.insert(consultants).values(parsed.data).returning();
  return NextResponse.json(created, { status: 201 });
}
