import { eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { consultantDependencies } from "@/db/schema";
import { can } from "@/lib/permissions";
import { getRequestIdentity } from "@/lib/request-auth";
import { isUuid } from "@/lib/http-validation";

const patchSchema = z.object({
  detail: z.string().trim().min(3).max(3000).optional(),
  risk: z.enum(["low", "medium", "high"]).optional(),
  outputId: z.string().uuid().nullable().optional(),
}).refine((value) => Object.values(value).some((item) => item !== undefined), "Provide a field to update.");

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const identity = await getRequestIdentity();
  if (!identity) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!can(identity.role, "dependencies:write")) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const parsed = patchSchema.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: "Invalid dependency update", issues: parsed.error.flatten() }, { status: 400 });
  const { id } = await params;
  if (!isUuid(id)) return NextResponse.json({ error: "Invalid dependency id" }, { status: 400 });
  const [updated] = await db.update(consultantDependencies).set(parsed.data).where(eq(consultantDependencies.id, id)).returning();
  if (!updated) return NextResponse.json({ error: "Dependency not found" }, { status: 404 });
  return NextResponse.json(updated);
}

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const identity = await getRequestIdentity();
  if (!identity) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (identity.role !== "admin") return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const { id } = await params;
  if (!isUuid(id)) return NextResponse.json({ error: "Invalid dependency id" }, { status: 400 });
  const [deleted] = await db.delete(consultantDependencies).where(eq(consultantDependencies.id, id)).returning({ id: consultantDependencies.id });
  if (!deleted) return NextResponse.json({ error: "Dependency not found" }, { status: 404 });
  return NextResponse.json({ ok: true });
}
