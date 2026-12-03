import type { getDashboardData } from "@/lib/dashboard-data";

export type CapacityFlag = {
  type: "individual_overload" | "delayed_dependency";
  severity: "medium" | "high";
  title: string;
  detail: string;
};

type DashboardData = Awaited<ReturnType<typeof getDashboardData>>;

export function getCapacityFlags(dashboard: DashboardData): CapacityFlag[] {
  const overloadFlags = dashboard.consultants
    .filter((consultant) => consultant.load.utilisation >= 90)
    .map((consultant) => ({
      type: "individual_overload" as const,
      severity: consultant.load.utilisation > 100 ? "high" as const : "medium" as const,
      title: `${consultant.name} is above target capacity`,
      detail: `${consultant.load.utilisation}% utilisation across ${consultant.load.assignedWorkstreams.length} active workstreams.`,
    }));

  const delayedDependencyFlags = dashboard.dependencies
    .filter((dependency) => dependency.risk === "high")
    .map((dependency) => ({
      type: "delayed_dependency" as const,
      severity: "high" as const,
      title: `${dependency.from?.name ?? "A consultant"} depends on ${dependency.to?.name ?? "another consultant"}`,
      detail: dependency.dependency,
    }));

  return [...overloadFlags, ...delayedDependencyFlags];
}
