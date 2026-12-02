import { getConsultant } from "@/lib/consultants";
import { scoreOutput, workloadStatus } from "@/lib/workload-score";

export type WorkDomain = "pillar" | "client" | "internal_ops";
export type WorkStatus = "not_started" | "in_progress" | "completed" | "delayed" | "cancelled";
export type EffortLevel = "low" | "medium" | "high";

export type WorkstreamActivity = {
  name: string;
  status: WorkStatus;
  assigneeId: string;
  dueDate: string;
};

export type Workstream = {
  id: string;
  domain: WorkDomain;
  name: string;
  alignment: string;
  portfolioOrProject: string;
  ownerId: string;
  supportingIds: string[];
  status: WorkStatus;
  deadline: string;
  recurrence: "one_off" | "monthly" | "quarterly" | "ad_hoc";
  complexity: EffortLevel;
  stakeholderIntensity: EffortLevel;
  deliveryUrgency: EffortLevel;
  timeRequirementHours: number;
  activities: WorkstreamActivity[];
};

export const workstreams: Workstream[] = [
  {
    id: "inclusive-growth-review",
    domain: "pillar",
    name: "Inclusive Growth Portfolio Review",
    alignment: "Inclusive Growth Pillar",
    portfolioOrProject: "Quarterly Portfolio Review",
    ownerId: "roy-kimathi",
    supportingIds: ["awuor-ayiecho", "wanjiru-gitua", "gabriel-mutua"],
    status: "in_progress",
    deadline: "2026-09-30",
    recurrence: "quarterly",
    complexity: "high",
    stakeholderIntensity: "high",
    deliveryUrgency: "high",
    timeRequirementHours: 52,
    activities: [
      { name: "Confirm portfolio output list", status: "completed", assigneeId: "roy-kimathi", dueDate: "2026-09-09" },
      { name: "Synthesize evidence pack", status: "in_progress", assigneeId: "awuor-ayiecho", dueDate: "2026-09-18" },
      { name: "Resolve cross-client dependencies", status: "in_progress", assigneeId: "wanjiru-gitua", dueDate: "2026-09-24" },
      { name: "Leadership decision memo", status: "not_started", assigneeId: "roy-kimathi", dueDate: "2026-09-29" },
    ],
  },
  {
    id: "client-reporting-cycle",
    domain: "client",
    name: "Client Reporting Cycle",
    alignment: "Client Work",
    portfolioOrProject: "September Client Commitments",
    ownerId: "wanjiru-gitua",
    supportingIds: ["roy-kimathi", "awuor-ayiecho", "mercy-naitore"],
    status: "in_progress",
    deadline: "2026-09-27",
    recurrence: "monthly",
    complexity: "medium",
    stakeholderIntensity: "high",
    deliveryUrgency: "high",
    timeRequirementHours: 44,
    activities: [
      { name: "Lock reporting scope", status: "completed", assigneeId: "wanjiru-gitua", dueDate: "2026-09-06" },
      { name: "Validate client deliverables", status: "in_progress", assigneeId: "roy-kimathi", dueDate: "2026-09-17" },
      { name: "Prepare learning annex", status: "in_progress", assigneeId: "awuor-ayiecho", dueDate: "2026-09-22" },
    ],
  },
  {
    id: "finance-month-end",
    domain: "internal_ops",
    name: "Finance Month-End Pack",
    alignment: "Finance",
    portfolioOrProject: "Internal Operations",
    ownerId: "mutile-mwongo",
    supportingIds: ["phelsia-achieng", "shem-otina"],
    status: "delayed",
    deadline: "2026-09-25",
    recurrence: "monthly",
    complexity: "medium",
    stakeholderIntensity: "medium",
    deliveryUrgency: "high",
    timeRequirementHours: 38,
    activities: [
      { name: "Tag costs to outputs", status: "in_progress", assigneeId: "mutile-mwongo", dueDate: "2026-09-18" },
      { name: "Reconcile procurement requests", status: "delayed", assigneeId: "mutile-mwongo", dueDate: "2026-09-20" },
      { name: "Share ops capacity note", status: "not_started", assigneeId: "phelsia-achieng", dueDate: "2026-09-24" },
    ],
  },
  {
    id: "hr-availability-baseline",
    domain: "internal_ops",
    name: "Availability Baseline",
    alignment: "HR",
    portfolioOrProject: "Lynchpin Availability",
    ownerId: "phelsia-achieng",
    supportingIds: ["roy-kimathi", "mutile-mwongo", "shem-otina"],
    status: "in_progress",
    deadline: "2026-09-28",
    recurrence: "monthly",
    complexity: "low",
    stakeholderIntensity: "medium",
    deliveryUrgency: "medium",
    timeRequirementHours: 24,
    activities: [
      { name: "Confirm planned leave", status: "completed", assigneeId: "phelsia-achieng", dueDate: "2026-09-08" },
      { name: "Overlay workload conflicts", status: "in_progress", assigneeId: "roy-kimathi", dueDate: "2026-09-21" },
      { name: "Publish team availability view", status: "not_started", assigneeId: "phelsia-achieng", dueDate: "2026-09-26" },
    ],
  },
];

export function getWorkstreamScore(workstream: Workstream) {
  return scoreOutput({
    complexity: workstream.complexity,
    stakeholderIntensity: workstream.stakeholderIntensity,
    deliveryUrgency: workstream.deliveryUrgency,
    activityCount: workstream.activities.length,
  });
}

export function getConsultantLoad(consultantId: string) {
  const assignedWorkstreams = workstreams.filter(
    (workstream) => workstream.ownerId === consultantId || workstream.supportingIds.includes(consultantId)
  );
  const workloadScore = assignedWorkstreams.reduce((total, workstream) => total + getWorkstreamScore(workstream), 0);
  const consultant = getConsultant(consultantId);
  const allocatedHours = consultant?.allocatedHours ?? 0;
  const weeklyCapacityHours = consultant?.weeklyCapacityHours ?? 40;

  return {
    assignedWorkstreams,
    workloadScore,
    workloadStatus: workloadStatus(workloadScore),
    allocatedHours,
    weeklyCapacityHours,
    utilisation: Math.round((allocatedHours / weeklyCapacityHours) * 100),
  };
}

export function getResolvedWorkstreams() {
  return workstreams.map((workstream) => ({
    ...workstream,
    score: getWorkstreamScore(workstream),
    owner: getConsultant(workstream.ownerId),
    supporting: workstream.supportingIds.map(getConsultant).filter(Boolean),
  }));
}
