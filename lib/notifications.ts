import { eq } from "drizzle-orm";
import { db } from "@/db";
import { consultants, notifications, users } from "@/db/schema";
import type { Role } from "@/lib/permissions";

type NotificationInput = {
  recipientIds: Array<string | null | undefined>;
  actorId?: string | null;
  kind: string;
  title: string;
  body: string;
  href?: string;
};

export async function notifyConsultants(input: NotificationInput) {
  const recipients = [...new Set(input.recipientIds.filter((id): id is string => Boolean(id) && id !== input.actorId))];
  if (!recipients.length) return;
  await db.insert(notifications).values(recipients.map((recipientConsultantId) => ({
    recipientConsultantId,
    actorConsultantId: input.actorId ?? null,
    kind: input.kind,
    title: input.title,
    body: input.body,
    href: input.href ?? "/gendashboard",
  })));
}

export async function consultantIdsForRole(role: Role) {
  const rows = await db.select({ id: consultants.id }).from(consultants)
    .innerJoin(users, eq(consultants.userId, users.id))
    .where(eq(users.role, role));
  return rows.map((row) => row.id);
}
