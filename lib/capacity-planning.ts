import { consultants, getConsultant } from "@/lib/consultants";
import { consultantDependencies } from "@/lib/dependencies";
import { getConsultantLoad, workstreams } from "@/lib/workstreams";

export type CapacityFlag = {
  type: "individual_overload" | "deadline_overlap" | "delayed_dependency" | "leave_workload_conflict";
  severity: "medium" | "high";
  title: string;
  detail: string;
};

export function getCapacityFlags(): CapacityFlag[] {
  const overloadFlags = consultants
    .map<CapacityFlag | null>((consultant) => {
      const load = getConsultantLoad(consultant.id);

      if (load.utilisation < 90) return null;

      return {
        type: "individual_overload",
        severity: load.utilisation > 100 ? "high" : "medium",
        title: `${consultant.name} is above target capacity`,
        detail: `${load.utilisation}% utilisation across ${load.assignedWorkstreams.length} active workstreams.`,
      };
    })
    .filter((flag): flag is CapacityFlag => Boolean(flag));

  const delayedDependencyFlags = consultantDependencies
    .filter((dependency) => dependency.risk === "high")
    .map((dependency) => {
      const from = getConsultant(dependency.fromId);
      const to = getConsultant(dependency.toId);
      const workstream = workstreams.find((item) => item.id === dependency.workstreamId);

      return {
        type: "delayed_dependency" as const,
        severity: "high" as const,
        title: `${from?.name ?? "A consultant"} depends on ${to?.name ?? "another consultant"}`,
        detail: `${workstream?.name ?? "A workstream"}: ${dependency.dependency}`,
      };
    });

  const leaveConflictFlags = workstreams
    .filter((workstream) =>
      [workstream.ownerId, ...workstream.supportingIds].some((consultantId) => getConsultant(consultantId)?.leaveImpact === "planned")
    )
    .map((workstream) => ({
      type: "leave_workload_conflict" as const,
      severity: "medium" as const,
      title: `${workstream.name} has planned leave exposure`,
      detail: "Approvers should review coverage before the deadline window closes.",
    }));

  return [...overloadFlags, ...delayedDependencyFlags, ...leaveConflictFlags];
}
