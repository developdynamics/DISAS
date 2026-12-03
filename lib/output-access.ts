import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { activities, outputSupportingStaff, outputs } from "@/db/schema";
import type { Role } from "@/lib/permissions";
import { can } from "@/lib/permissions";
import { getConsultantIdForUser } from "@/lib/request-auth";

export async function canReadOutput(identity: { userId: string; role: Role }, outputId: string) {
  if (can(identity.role, "outputs:write")) return true;
  if (!can(identity.role, "outputs:read:assigned")) return false;

  const consultantId = await getConsultantIdForUser(identity.userId);
  if (!consultantId) return false;

  const output = await db.query.outputs.findFirst({
    columns: { id: true },
    where: and(eq(outputs.id, outputId), eq(outputs.ownerConsultantId, consultantId)),
  });
  if (output) return true;

  const support = await db.query.outputSupportingStaff.findFirst({
    columns: { outputId: true },
    where: and(eq(outputSupportingStaff.outputId, outputId), eq(outputSupportingStaff.consultantId, consultantId)),
  });
  if (support) return true;

  const activity = await db.query.activities.findFirst({
    columns: { id: true },
    where: and(eq(activities.outputId, outputId), eq(activities.assignedConsultantId, consultantId)),
  });
  return Boolean(activity);
}
