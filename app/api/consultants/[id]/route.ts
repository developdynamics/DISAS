import { eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { consultantExpertise, consultantSkills, consultants, expertiseAreas, skills, users } from "@/db/schema";
import { can } from "@/lib/permissions";
import { getConsultantIdForUser, getRequestIdentity } from "@/lib/request-auth";

const idSchema = z.string().uuid();

const updateSchema = z.object({
  jobTitle: z.string().trim().min(2).max(200).optional(),
  organisationalAlignment: z.string().trim().max(300).nullable().optional(),
  status: z.enum(["active", "on_leave", "unavailable", "offboarded"]).optional(),
  weeklyCapacityHours: z.number().int().min(1).max(80).optional(),
  bio: z.string().trim().max(5000).nullable().optional(),
}).refine((value) => Object.values(value).some((field) => field !== undefined), "Provide a field to update.");

async function loadConsultant(id: string) {
  const consultant = await db.query.consultants.findFirst({ where: eq(consultants.id, id) });
  if (!consultant) return null;

  const [user, skillRows, expertiseRows] = await Promise.all([
    db.query.users.findFirst({
      columns: { id: true, name: true, email: true, image: true, role: true },
      where: eq(users.id, consultant.userId),
    }),
    db.select({ id: skills.id, name: skills.name, proficiency: consultantSkills.proficiency })
      .from(consultantSkills)
      .innerJoin(skills, eq(consultantSkills.skillId, skills.id))
      .where(eq(consultantSkills.consultantId, id)),
    db.select({ id: expertiseAreas.id, name: expertiseAreas.name })
      .from(consultantExpertise)
      .innerJoin(expertiseAreas, eq(consultantExpertise.expertiseAreaId, expertiseAreas.id))
      .where(eq(consultantExpertise.consultantId, id)),
  ]);

  return { ...consultant, user, skills: skillRows, expertise: expertiseRows.map((item) => item.name) };
}

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const identity = await getRequestIdentity();
  if (!identity) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  if (!idSchema.safeParse(id).success) return NextResponse.json({ error: "Invalid consultant id" }, { status: 400 });

  const ownConsultantId = can(identity.role, "consultants:read:self")
    ? await getConsultantIdForUser(identity.userId)
    : null;
  if (!can(identity.role, "consultants:read") && ownConsultantId !== id) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const consultant = await loadConsultant(id);
  if (!consultant) return NextResponse.json({ error: "Consultant not found" }, { status: 404 });
  return NextResponse.json(consultant);
}

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const identity = await getRequestIdentity();
  if (!identity) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!can(identity.role, "consultants:write")) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const parsed = updateSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid consultant update", issues: parsed.error.flatten() }, { status: 400 });
  }

  const { id } = await params;
  if (!idSchema.safeParse(id).success) return NextResponse.json({ error: "Invalid consultant id" }, { status: 400 });

  const [updated] = await db.update(consultants)
    .set({ ...parsed.data, updatedAt: new Date() })
    .where(eq(consultants.id, id))
    .returning({ id: consultants.id });
  if (!updated) return NextResponse.json({ error: "Consultant not found" }, { status: 404 });

  return NextResponse.json(await loadConsultant(id));
}
