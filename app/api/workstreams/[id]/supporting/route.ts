import { and, eq, inArray, like } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { consultantDependencies, consultants, outputSupportingStaff, outputs } from "@/db/schema";
import { can } from "@/lib/permissions";
import { canReadOutput } from "@/lib/output-access";
import { getConsultantIdForUser, getRequestIdentity } from "@/lib/request-auth";
import { isUuid } from "@/lib/http-validation";

const supportingSchema = z.object({ consultantIds: z.array(z.string().uuid()).max(100) })
  .refine((value) => new Set(value.consultantIds).size === value.consultantIds.length, {
    path: ["consultantIds"],
    message: "A consultant can only be listed once.",
  });

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const identity = await getRequestIdentity();
  if (!identity) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;
  if (!isUuid(id)) return NextResponse.json({ error: "Invalid workstream id" }, { status: 400 });
  if (!await canReadOutput(identity, id)) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json(await db.query.outputSupportingStaff.findMany({ where: eq(outputSupportingStaff.outputId, id) }));
}

export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const identity = await getRequestIdentity();
  if (!identity) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const canManageAny = can(identity.role, "outputs:write");
  const consultantId = !canManageAny ? await getConsultantIdForUser(identity.userId) : null;
  if (!canManageAny && !can(identity.role, "outputs:write:self")) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const parsed = supportingSchema.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: "Invalid supporting staff", issues: parsed.error.flatten() }, { status: 400 });
  const { id } = await params;
  if (!isUuid(id)) return NextResponse.json({ error: "Invalid workstream id" }, { status: 400 });
  const output = await db.query.outputs.findFirst({ columns: { id: true, ownerConsultantId: true, name: true }, where: eq(outputs.id, id) });
  if (!output) return NextResponse.json({ error: "Workstream not found" }, { status: 404 });
  if (!canManageAny && output.ownerConsultantId !== consultantId) return NextResponse.json({ error: "You can only manage support for outputs you own" }, { status: 403 });

  const consultantIds = parsed.data.consultantIds.filter((item) => item !== output.ownerConsultantId);
  if (consultantIds.length) {
    const found = await db.select({ id: consultants.id }).from(consultants).where(inArray(consultants.id, consultantIds));
    if (found.length !== consultantIds.length) return NextResponse.json({ error: "One or more consultants were not found" }, { status: 400 });
  }

  const rows = consultantIds.map((supportingConsultantId) => ({ outputId: id, consultantId: supportingConsultantId }));
  const deleteOutputSupport = db.delete(outputSupportingStaff).where(eq(outputSupportingStaff.outputId, id));
  const deleteDependencies = db.delete(consultantDependencies).where(and(eq(consultantDependencies.outputId, id), like(consultantDependencies.detail, "Supports output: %")));
  if (consultantIds.length) {
    await db.batch([
      deleteOutputSupport,
      db.insert(outputSupportingStaff).values(rows),
      deleteDependencies,
      db.insert(consultantDependencies).values(consultantIds.map((providerConsultantId) => ({
      providerConsultantId,
      dependentConsultantId: output.ownerConsultantId,
      outputId: id,
      detail: `Supports output: ${output.name}`,
      risk: "medium" as const,
      }))),
    ]);
  } else {
    await db.batch([deleteOutputSupport, deleteDependencies]);
  }
  return NextResponse.json(rows);
}
