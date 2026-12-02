import { consultants } from "@/lib/consultants";
import { consultantDependencies, getResolvedDependencies } from "@/lib/dependencies";
import { getConsultantLoad, getResolvedWorkstreams, workstreams } from "@/lib/workstreams";

export function getDashboardData() {
  const totalOutputs = workstreams.length;
  const delayedOutputs = workstreams.filter((workstream) => workstream.status === "delayed").length;
  const completedActivities = workstreams.flatMap((workstream) => workstream.activities).filter(
    (activity) => activity.status === "completed"
  ).length;
  const totalActivities = workstreams.flatMap((workstream) => workstream.activities).length;
  const averageUtilisation = Math.round(
    consultants.reduce((total, consultant) => total + (consultant.allocatedHours / consultant.weeklyCapacityHours) * 100, 0) /
      consultants.length
  );
  const highRiskDependencies = consultantDependencies.filter((dependency) => dependency.risk === "high").length;

  return {
    totalOutputs,
    delayedOutputs,
    completedActivities,
    totalActivities,
    averageUtilisation,
    highRiskDependencies,
    consultants: consultants.map((consultant) => ({
      ...consultant,
      load: getConsultantLoad(consultant.id),
    })),
    workstreams: getResolvedWorkstreams(),
    dependencies: getResolvedDependencies(),
  };
}
