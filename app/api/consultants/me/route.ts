import { eq, inArray } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { consultantExpertise, consultantSkills, consultants, expertiseAreas, skills, users } from "@/db/schema";
import { getConsultantIdForUser, getRequestIdentity } from "@/lib/request-auth";

const profileSchema = z.object({
  name: z.string().trim().min(2).max(200).optional(),
  image: z.string().max(350_000).nullable().optional(),
  jobTitle: z.string().trim().min(2).max(200).optional(),
  organisationalAlignment: z.string().trim().max(300).nullable().optional(),
  weeklyCapacityHours: z.number().int().min(1).max(80).optional(),
  status: z.enum(["active", "on_leave", "unavailable", "sick"]).optional(),
  bio: z.string().trim().max(5000).nullable().optional(),
  skills: z.array(z.object({ name: z.string().trim().min(1).max(100), proficiency: z.number().int().min(1).max(5) })).max(100).optional(),
  expertise: z.array(z.string().trim().min(1).max(200)).max(100).optional(),
})
  .refine((value) => Object.values(value).some((item) => item !== undefined), "Provide at least one profile field to update.")
  .refine(
    ({ image }) => image === undefined || image === null || image.startsWith("https://") || image.startsWith("http://") || /^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/]+=*$/.test(image),
    "Provide a supported profile image.",
  );

export async function GET() {
  const identity = await getRequestIdentity();
  if (!identity) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const consultantId = await getConsultantIdForUser(identity.userId);
  if (!consultantId) return NextResponse.json({ error: "Consultant profile is not provisioned" }, { status: 409 });

  const profile = await db.query.consultants.findFirst({ where: eq(consultants.id, consultantId) });
  const user = await db.query.users.findFirst({
    columns: { id: true, name: true, email: true, image: true },
    where: eq(users.id, identity.userId),
  });
  const [skillRows, expertiseRows] = await Promise.all([
    db.select({ id: skills.id, name: skills.name, proficiency: consultantSkills.proficiency })
      .from(consultantSkills).innerJoin(skills, eq(consultantSkills.skillId, skills.id))
      .where(eq(consultantSkills.consultantId, consultantId)),
    db.select({ id: expertiseAreas.id, name: expertiseAreas.name })
      .from(consultantExpertise).innerJoin(expertiseAreas, eq(consultantExpertise.expertiseAreaId, expertiseAreas.id))
      .where(eq(consultantExpertise.consultantId, consultantId)),
  ]);
  return NextResponse.json({ ...profile, user, skills: skillRows, expertise: expertiseRows.map((row) => row.name) });
}

export async function PATCH(req: NextRequest) {
  const identity = await getRequestIdentity();
  if (!identity) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const parsed = profileSchema.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: "Invalid profile", issues: parsed.error.flatten() }, { status: 400 });
  const consultantId = await getConsultantIdForUser(identity.userId);
  if (!consultantId) return NextResponse.json({ error: "Consultant profile is not provisioned" }, { status: 409 });

  const { name, image, skills: skillInput, expertise: expertiseInput } = parsed.data;
  if (name !== undefined || image !== undefined) {
    await db.update(users).set({
      ...(name !== undefined ? { name } : {}),
      ...(image !== undefined ? { image } : {}),
      updatedAt: new Date(),
    }).where(eq(users.id, identity.userId));
  }
  const consultantFields = {
    jobTitle: parsed.data.jobTitle,
    organisationalAlignment: parsed.data.organisationalAlignment,
    weeklyCapacityHours: parsed.data.weeklyCapacityHours,
    status: parsed.data.status,
    bio: parsed.data.bio,
  };
  if (Object.values(consultantFields).some((value) => value !== undefined)) {
    await db.update(consultants).set({ ...consultantFields, updatedAt: new Date() }).where(eq(consultants.id, consultantId));
  }

  if (skillInput !== undefined) {
    const uniqueSkills = [...new Map(skillInput.map((skill) => [skill.name.toLowerCase(), skill])).values()];
    if (uniqueSkills.length) {
      await db.insert(skills).values(uniqueSkills.map((skill) => ({ name: skill.name }))).onConflictDoNothing({ target: skills.name });
    }
    await db.delete(consultantSkills).where(eq(consultantSkills.consultantId, consultantId));
    if (uniqueSkills.length) {
      const skillRows = await db.select({ id: skills.id, name: skills.name }).from(skills)
        .where(inArray(skills.name, uniqueSkills.map((skill) => skill.name)));
      const proficiencyByName = new Map(uniqueSkills.map((skill) => [skill.name.toLowerCase(), skill.proficiency]));
      if (skillRows.length) await db.insert(consultantSkills).values(skillRows.map((skill) => ({
        consultantId,
        skillId: skill.id,
        proficiency: proficiencyByName.get(skill.name.toLowerCase()) ?? 3,
      })));
    }
  }

  if (expertiseInput !== undefined) {
    const uniqueExpertise = [...new Map(expertiseInput.map((name) => [name.toLowerCase(), name.trim()])).values()];
    if (uniqueExpertise.length) {
      await db.insert(expertiseAreas).values(uniqueExpertise.map((name) => ({ name }))).onConflictDoNothing({ target: expertiseAreas.name });
    }
    await db.delete(consultantExpertise).where(eq(consultantExpertise.consultantId, consultantId));
    if (uniqueExpertise.length) {
      const expertiseRows = await db.select({ id: expertiseAreas.id }).from(expertiseAreas)
        .where(inArray(expertiseAreas.name, uniqueExpertise));
      if (expertiseRows.length) await db.insert(consultantExpertise).values(expertiseRows.map((item) => ({ consultantId, expertiseAreaId: item.id })));
    }
  }
  return GET();
}
