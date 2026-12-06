import { eq } from "drizzle-orm";
import { db } from "@/db";
import { consultants } from "@/db/schema";
import { auth } from "@/lib/auth";
import type { Role } from "@/lib/permissions";

export async function getRequestIdentity() {
  const session = await auth();
  if (!session?.user) return null;

  const user = session.user as { id?: string; role?: Role; email?: string | null };
  if (!user.id) return null;

  return { userId: user.id, role: user.role ?? "consultant", email: user.email?.toLowerCase() ?? null };
}

export async function getConsultantIdForUser(userId: string) {
  const consultant = await db.query.consultants.findFirst({
    columns: { id: true },
    where: eq(consultants.userId, userId),
  });

  return consultant?.id ?? null;
}
