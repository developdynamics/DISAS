import { and, desc, eq, gte, isNull, lte, or } from "drizzle-orm";
import { db } from "@/db";
import {
  activities,
  clientProjects,
  clients,
  consultantDependencies,
  consultantExpertise,
  consultantKeyPortfolios,
  consultantSkills,
  consultantStrongSeconds,
  consultants,
  expertiseAreas,
  internalFunctions,
  loeAllocations,
  monthlyOutputActivities,
  monthlyOutputs,
  outputSupportingStaff,
  outputs,
  portfolios,
  pillars,
  skills,
  users,
} from "@/db/schema";
import { workloadStatus } from "@/lib/workload-score";

function dateLabel(value: Date | null | undefined) {
  return value ? value.toISOString().slice(0, 10) : "Not set";
}

function initials(name: string) {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]?.toUpperCase()).join("") || "??";
}

export async function getDashboardData() {
  const [consultantRows, userRows, outputRows, activityRows, supportingRows, allocationRows, dependencyRows, monthlyRows, monthlyActivityRows, skillRows, expertiseRows, keyPortfolioRows, strongSecondRows,
    portfolioRows, pillarRows, projectRows, clientRows, functionRows] = await Promise.all([
    db.select().from(consultants),
    db.select({ id: users.id, name: users.name, email: users.email, image: users.image }).from(users),
    db.select().from(outputs).orderBy(desc(outputs.createdAt)),
    db.select().from(activities),
    db.select().from(outputSupportingStaff),
    db.select().from(loeAllocations).where(and(lte(loeAllocations.startDate, new Date()), or(isNull(loeAllocations.endDate), gte(loeAllocations.endDate, new Date())))),
    db.select().from(consultantDependencies).orderBy(desc(consultantDependencies.createdAt)),
    db.select().from(monthlyOutputs),
    db.select().from(monthlyOutputActivities),
    db.select({ consultantId: consultantSkills.consultantId, name: skills.name, proficiency: consultantSkills.proficiency })
      .from(consultantSkills).innerJoin(skills, eq(consultantSkills.skillId, skills.id)),
    db.select({ consultantId: consultantExpertise.consultantId, name: expertiseAreas.name })
      .from(consultantExpertise).innerJoin(expertiseAreas, eq(consultantExpertise.expertiseAreaId, expertiseAreas.id)),
    db.select().from(consultantKeyPortfolios).orderBy(consultantKeyPortfolios.sortOrder),
    db.select().from(consultantStrongSeconds).orderBy(consultantStrongSeconds.sortOrder),
    db.select().from(portfolios),
    db.select().from(pillars),
    db.select().from(clientProjects),
    db.select().from(clients),
    db.select().from(internalFunctions),
  ]);

  const userById = new Map(userRows.map((user) => [user.id, user]));
  const consultantById = new Map<string, (typeof consultantRows)[number]>(consultantRows.map((row) => [row.id, row]));
  const consultantNameById = new Map(consultantRows.map((row) => {
    const user = userById.get(row.userId);
    const name = user?.name?.trim() || user?.email?.split("@")[0] || "Unnamed consultant";
    return [row.id, name] as const;
  }));
  const activityByOutput = new Map<string, typeof activityRows>();
  activityRows.forEach((activity) => activityByOutput.set(activity.outputId, [...(activityByOutput.get(activity.outputId) ?? []), activity]));
  const supportByOutput = new Map<string, string[]>();
  supportingRows.forEach((staff) => supportByOutput.set(staff.outputId, [...(supportByOutput.get(staff.outputId) ?? []), staff.consultantId]));
  const skillsByConsultant = new Map<string, string[]>();
  skillRows.forEach((skill) => skillsByConsultant.set(skill.consultantId, [...(skillsByConsultant.get(skill.consultantId) ?? []), skill.name]));
  const expertiseByConsultant = new Map<string, string[]>();
  expertiseRows.forEach((area) => expertiseByConsultant.set(area.consultantId, [...(expertiseByConsultant.get(area.consultantId) ?? []), area.name]));
  const keyPortfoliosByConsultant = new Map<string, string[]>();
  keyPortfolioRows.forEach((item) => keyPortfoliosByConsultant.set(item.consultantId, [...(keyPortfoliosByConsultant.get(item.consultantId) ?? []), item.name]));
  const strongSecondsByConsultant = new Map<string, string[]>();
  strongSecondRows.forEach((item) => strongSecondsByConsultant.set(item.consultantId, [...(strongSecondsByConsultant.get(item.consultantId) ?? []), item.name]));
  const portfolioById = new Map(portfolioRows.map((row) => [row.id, row]));
  const pillarById = new Map(pillarRows.map((row) => [row.id, row]));
  const projectById = new Map(projectRows.map((row) => [row.id, row]));
  const clientById = new Map(clientRows.map((row) => [row.id, row]));
  const functionById = new Map(functionRows.map((row) => [row.id, row]));
  const monthlyById = new Map(monthlyRows.map((row) => [row.id, row]));
  const monthlyActivityById = new Map(monthlyActivityRows.map((row) => [row.id, row]));

  const resolvedWorkstreams = outputRows.map((output) => {
    const owner = consultantById.get(output.ownerConsultantId);
    const supportingIds = supportByOutput.get(output.id) ?? [];
    const outputActivities = activityByOutput.get(output.id) ?? [];
    const alignment = output.domain === "pillar"
      ? portfolioById.get(output.portfolioId ?? "")?.name ?? "Pillar work"
      : output.domain === "client"
        ? projectById.get(output.clientProjectId ?? "")?.name ?? "Client work"
        : functionById.get(output.internalFunctionId ?? "")?.name ?? "Internal operations";
    const domainName = output.domain === "pillar"
      ? pillarById.get(portfolioById.get(output.portfolioId ?? "")?.pillarId ?? "")?.name ?? "Pillar"
      : output.domain === "client"
        ? clientById.get(projectById.get(output.clientProjectId ?? "")?.clientId ?? "")?.name ?? "Client"
        : "Internal Ops";

    return {
      id: output.id,
      domain: output.domain,
      name: output.name,
      alignment: domainName,
      portfolioOrProject: alignment,
      ownerId: output.ownerConsultantId,
      owner: owner ? { id: owner.id, name: consultantNameById.get(owner.id) ?? "Unnamed consultant" } : undefined,
      supportingIds,
      supporting: supportingIds.map((id) => ({ id, name: consultantNameById.get(id) ?? "Unnamed consultant" })),
      status: output.status,
      deadline: dateLabel(output.deadline),
      recurrence: output.recurrence ?? "one_off",
      complexity: output.complexity,
      stakeholderIntensity: output.stakeholderIntensity,
      deliveryUrgency: output.deliveryUrgency,
      timeRequirementHours: output.timeRequirementHours ?? 0,
      score: output.workloadScore,
      workloadScore: output.workloadScore,
      activities: outputActivities.map((activity) => ({
        id: activity.id,
        name: activity.name,
        status: activity.status,
        assigneeId: activity.assignedConsultantId ?? "",
        dueDate: dateLabel(activity.dueDate),
      })),
    };
  });

  const consultantData = consultantRows.map((consultant) => {
    const user = userById.get(consultant.userId);
    const name = consultantNameById.get(consultant.id) ?? "Unnamed consultant";
    const loadRows = resolvedWorkstreams.filter((workstream) => workstream.ownerId === consultant.id || workstream.supportingIds.includes(consultant.id));
    const workloadScore = loadRows.reduce((total, workstream) => total + workstream.workloadScore, 0);
    const allocatedHours = allocationRows.filter((allocation) => allocation.consultantId === consultant.id)
      .reduce((total, allocation) => total + allocation.allocatedHoursPerWeek, 0);
    const weeklyCapacityHours = consultant.weeklyCapacityHours;
    return {
      id: consultant.id,
      userId: consultant.userId,
      name,
      email: user?.email ?? "",
      image: user?.image ?? null,
      initials: initials(name),
      role: consultant.jobTitle,
      primaryHome: consultant.organisationalAlignment ?? "Not set",
      organisationalAlignment: consultant.organisationalAlignment ?? "Not set",
      status: consultant.status,
      weeklyCapacityHours,
      allocatedHours,
      roleClarity: "",
      corePurpose: consultant.bio ?? "",
      keyPortfolios: keyPortfoliosByConsultant.get(consultant.id) ?? [],
      decisionRights: { decide: "", accountable: "" },
      strongSeconds: strongSecondsByConsultant.get(consultant.id) ?? [],
      commercialAmbitionUsd: consultant.commercialAmbitionUsd,
      expertise: expertiseByConsultant.get(consultant.id) ?? [],
      skills: skillsByConsultant.get(consultant.id) ?? [],
      leaveImpact: "none" as const,
      load: {
        assignedWorkstreams: loadRows,
        workloadScore,
        workloadStatus: workloadStatus(workloadScore),
        allocatedHours,
        weeklyCapacityHours,
        utilisation: weeklyCapacityHours ? Math.round((allocatedHours / weeklyCapacityHours) * 100) : 0,
      },
    };
  });

  const consultantDataById = new Map(consultantData.map((consultant) => [consultant.id, consultant]));
  const dependencies = dependencyRows.map((dependency) => ({
    id: dependency.id,
    fromId: dependency.providerConsultantId,
    toId: dependency.dependentConsultantId,
    workstreamId: dependency.outputId ?? dependency.monthlyOutputId ?? "",
    dependency: dependency.detail,
    risk: dependency.risk,
    from: consultantDataById.get(dependency.providerConsultantId),
    to: consultantDataById.get(dependency.dependentConsultantId),
    workstream: dependency.outputId
      ? resolvedWorkstreams.find((workstream) => workstream.id === dependency.outputId)
      : dependency.monthlyOutputId
        ? (() => {
            const monthly = monthlyById.get(dependency.monthlyOutputId!);
            const activity = dependency.monthlyOutputActivityId ? monthlyActivityById.get(dependency.monthlyOutputActivityId) : null;
            return monthly ? { id: monthly.id, name: activity ? `${monthly.name} · ${activity.name}` : monthly.name } : undefined;
          })()
        : undefined,
  }));

  const totalActivities = activityRows.length;
  const completedActivities = activityRows.filter((activity) => activity.status === "completed").length;
  const averageUtilisation = consultantData.length
    ? Math.round(consultantData.reduce((sum, consultant) => sum + consultant.load.utilisation, 0) / consultantData.length)
    : 0;

  return {
    totalOutputs: outputRows.length,
    delayedOutputs: outputRows.filter((output) => output.status === "delayed").length,
    completedActivities,
    totalActivities,
    averageUtilisation,
    highRiskDependencies: dependencies.filter((dependency) => dependency.risk === "high").length,
    consultants: consultantData,
    workstreams: resolvedWorkstreams,
    dependencies,
  };
}
