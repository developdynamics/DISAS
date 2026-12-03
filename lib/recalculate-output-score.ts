import { eq } from "drizzle-orm";
import { db } from "@/db";
import { activities, outputs } from "@/db/schema";
import { scoreOutput } from "@/lib/workload-score";

export async function recalculateOutputScore(outputId: string) {
  const output = await db.query.outputs.findFirst({ where: eq(outputs.id, outputId) });
  if (!output) return;
  const activityRows = await db.select({ id: activities.id }).from(activities).where(eq(activities.outputId, outputId));
  const workloadScore = scoreOutput({
    complexity: output.complexity,
    stakeholderIntensity: output.stakeholderIntensity,
    deliveryUrgency: output.deliveryUrgency,
    activityCount: activityRows.length,
  });
  await db.update(outputs).set({ workloadScore, updatedAt: new Date() }).where(eq(outputs.id, outputId));
}
