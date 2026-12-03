import { desc, eq, or } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { consultantDependencies } from "@/db/schema";
import { can } from "@/lib/permissions";
import { getConsultantIdForUser, getRequestIdentity } from "@/lib/request-auth";

const dependencySchema = z.object({
  providerConsultantId: z.string().uuid(),
  dependentConsultantId: z.string().uuid(),
  outputId: z.string().uuid().nullable().optional(),
  detail: z.string().trim().min(3).max(3000),
  risk: z.enum(["low", "medium", "high"]).default("medium"),
}).refine((value) => value.providerConsultantId !== value.dependentConsultantId, {
  path: ["dependentConsultantId"],
  message: "A consultant cannot depend on themselves.",
});

export async function GET() {
  const identity = await getRequestIdentity();
  if (!identity) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!can(identity.role, "dependencies:read")) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  if (identity.role === "consultant") {
    const consultantId = await getConsultantIdForUser(identity.userId);
    if (!consultantId) return NextResponse.json({ error: "Consultant profile is not provisioned" }, { status: 409 });
    const own = await db.query.consultantDependencies.findMany({
      where: or(
        eq(consultantDependencies.providerConsultantId, consultantId),
        eq(consultantDependencies.dependentConsultantId, consultantId),
      ),
      orderBy: [desc(consultantDependencies.createdAt)],
    });
    return NextResponse.json(own);
  }

  return NextResponse.json(await db.query.consultantDependencies.findMany({ orderBy: [desc(consultantDependencies.createdAt)] }));
}

export async function POST(req: NextRequest) {
  const identity = await getRequestIdentity();
  if (!identity) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!can(identity.role, "dependencies:write")) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const parsed = dependencySchema.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: "Invalid dependency", issues: parsed.error.flatten() }, { status: 400 });
  const [created] = await db.insert(consultantDependencies).values(parsed.data).returning();
  return NextResponse.json(created, { status: 201 });
}
