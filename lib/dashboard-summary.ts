import { and, eq, gte, lte, or, isNull } from "drizzle-orm";
import { db } from "@/db";
import { activities, clientProjects, consultants, loeAllocations, monthlyOutputs, operationalRequests, outputs } from "@/db/schema";
import { getEastAfricaPeriod } from "@/lib/monthly-output-period";

export async function getDashboardSummary() {
  const now = new Date();
  const period = getEastAfricaPeriod(now);
  const [outputRows, monthlyRows, activityRows, allocationRows, consultantRows, projectRows, requestRows] = await Promise.all([
    db.select({ domain: outputs.domain, status: outputs.status, workloadScore: outputs.workloadScore }).from(outputs),
    db.select({ status: monthlyOutputs.status }).from(monthlyOutputs).where(and(eq(monthlyOutputs.year, period.year), eq(monthlyOutputs.month, period.month))),
    db.select({ status: activities.status }).from(activities),
    db.select({ hours: loeAllocations.allocatedHoursPerWeek }).from(loeAllocations).where(and(lte(loeAllocations.startDate, now), or(isNull(loeAllocations.endDate), gte(loeAllocations.endDate, now)))),
    db.select({ hours: consultants.weeklyCapacityHours }).from(consultants),
    db.select({ id: clientProjects.id }).from(clientProjects),
    db.select({ status: operationalRequests.status }).from(operationalRequests),
  ]);
  const countStatuses = <T extends { status: string }>(rows: T[]) => rows.reduce<Record<string, number>>((counts, row) => {
    counts[row.status] = (counts[row.status] ?? 0) + 1;
    return counts;
  }, {});
  return {
    year: period.year,
    month: period.month,
    outputs: outputRows.length,
    outputsByDomain: outputRows.reduce<Record<string, number>>((counts, row) => { counts[row.domain] = (counts[row.domain] ?? 0) + 1; return counts; }, {}),
    outputsByStatus: countStatuses(outputRows),
    averageOutputLoad: outputRows.length ? Math.round(outputRows.reduce((sum, row) => sum + row.workloadScore, 0) / outputRows.length) : 0,
    monthlyDeliverables: monthlyRows.length,
    monthlyByStatus: countStatuses(monthlyRows),
    activities: activityRows.length,
    completedActivities: activityRows.filter((row) => row.status === "completed").length,
    activeProjects: projectRows.length,
    allocatedHoursPerWeek: Math.round(allocationRows.reduce((sum, row) => sum + row.hours, 0) * 10) / 10,
    availableHoursPerWeek: consultantRows.reduce((sum, row) => sum + row.hours, 0),
    operationalRequests: requestRows.length,
    openOperationalRequests: requestRows.filter((row) => row.status === "pending_lead" || row.status === "pending_finance").length,
  };
}
