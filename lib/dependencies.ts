import { getConsultant } from "@/lib/consultants";
import { workstreams } from "@/lib/workstreams";

export type ConsultantDependency = {
  fromId: string;
  toId: string;
  workstreamId: string;
  dependency: string;
  risk: "low" | "medium" | "high";
};

export const consultantDependencies: ConsultantDependency[] = [
  {
    fromId: "shem-otina",
    toId: "nyawira-wachira",
    workstreamId: "inclusive-growth-review",
    dependency: "Strategic communications depends on Shem's visual system and campaign asset direction.",
    risk: "high",
  },
  {
    fromId: "shem-otina",
    toId: "zaki-james",
    workstreamId: "hr-availability-baseline",
    dependency: "Dashboard rollout depends on Shem's interface assets and visual QA.",
    risk: "medium",
  },
  {
    fromId: "shem-otina",
    toId: "wanjiru-gitua",
    workstreamId: "client-reporting-cycle",
    dependency: "Client reporting packs depend on Shem's production templates and final layout support.",
    risk: "medium",
  },
  {
    fromId: "shem-otina",
    toId: "mercy-naitore",
    workstreamId: "hr-availability-baseline",
    dependency: "People systems communications depend on Shem's reusable culture and profile assets.",
    risk: "medium",
  },
  {
    fromId: "shem-otina",
    toId: "gabriel-mutua",
    workstreamId: "inclusive-growth-review",
    dependency: "Community practice outputs depend on Shem's facilitation materials and production polish.",
    risk: "low",
  },
  {
    fromId: "shem-otina",
    toId: "victor-kimanthi",
    workstreamId: "client-reporting-cycle",
    dependency: "Partnership convening follow-through depends on Shem's event and media collateral.",
    risk: "low",
  },

  {
    fromId: "nyawira-wachira",
    toId: "victor-kimanthi",
    workstreamId: "client-reporting-cycle",
    dependency: "Partnership conversion depends on Nyawira's audience narrative and inclusion framing.",
    risk: "high",
  },
  {
    fromId: "victor-kimanthi",
    toId: "rasheed-mutaha-ndungu",
    workstreamId: "inclusive-growth-review",
    dependency: "Market-growth sequencing depends on Victor's partnership pipeline and convening commitments.",
    risk: "high",
  },
  {
    fromId: "rasheed-mutaha-ndungu",
    toId: "gabriel-mutua",
    workstreamId: "inclusive-growth-review",
    dependency: "Collective-impact delivery depends on Rasheed's market and cohort-growth priorities being locked.",
    risk: "medium",
  },
  {
    fromId: "gabriel-mutua",
    toId: "mutile-mwongo",
    workstreamId: "finance-month-end",
    dependency: "Innovation-lab practice decisions depend on Gabriel's field delivery and community feedback loop.",
    risk: "medium",
  },

  {
    fromId: "mutile-mwongo",
    toId: "phelsia-achieng",
    workstreamId: "hr-availability-baseline",
    dependency: "Insights work depends on Mutile's systems-practice assumptions for availability and delivery rhythms.",
    risk: "high",
  },
  {
    fromId: "mutile-mwongo",
    toId: "gabriel-mutua",
    workstreamId: "inclusive-growth-review",
    dependency: "Collective-impact facilitation depends on Mutile's method design and practice quality gates.",
    risk: "high",
  },
  {
    fromId: "mutile-mwongo",
    toId: "rasheed-mutaha-ndungu",
    workstreamId: "client-reporting-cycle",
    dependency: "Growth strategy depends on Mutile's systems sprint framing before market commitments are finalized.",
    risk: "medium",
  },
  {
    fromId: "mutile-mwongo",
    toId: "roy-kimathi",
    workstreamId: "finance-month-end",
    dependency: "Finance analysis depends on Mutile's reconciliation of practice and operations assumptions.",
    risk: "medium",
  },
  {
    fromId: "mutile-mwongo",
    toId: "awuor-ayiecho",
    workstreamId: "inclusive-growth-review",
    dependency: "Investment design depends on Mutile's systems-method inputs for portfolio review choices.",
    risk: "low",
  },

  {
    fromId: "phelsia-achieng",
    toId: "awuor-ayiecho",
    workstreamId: "inclusive-growth-review",
    dependency: "Investment recommendations depend on Phelsia's evidence synthesis and foresight brief.",
    risk: "medium",
  },
  {
    fromId: "awuor-ayiecho",
    toId: "roy-kimathi",
    workstreamId: "finance-month-end",
    dependency: "Investment analysis depends on Awuor's capital architecture assumptions and fund advisory model.",
    risk: "medium",
  },
  {
    fromId: "roy-kimathi",
    toId: "wanjiru-gitua",
    workstreamId: "inclusive-growth-review",
    dependency: "Operating records depend on Roy's finance and investment analysis being reconciled.",
    risk: "high",
  },

  {
    fromId: "maqc-eric-gitau",
    toId: "waithira-kibinda",
    workstreamId: "inclusive-growth-review",
    dependency: "Governance architecture depends on MaqC's institutional direction and stewardship choices.",
    risk: "high",
  },
  {
    fromId: "maqc-eric-gitau",
    toId: "kabutu-kelvin",
    workstreamId: "finance-month-end",
    dependency: "Entity compliance and risk posture depend on MaqC's institutional trade-off decisions.",
    risk: "high",
  },
  {
    fromId: "maqc-eric-gitau",
    toId: "mercy-naitore",
    workstreamId: "hr-availability-baseline",
    dependency: "People and performance rhythms depend on MaqC's role clarity and institutional direction.",
    risk: "medium",
  },
  {
    fromId: "maqc-eric-gitau",
    toId: "wanjiru-gitua",
    workstreamId: "client-reporting-cycle",
    dependency: "Executive coordination depends on MaqC's sequencing of high-stakes decisions and follow-through.",
    risk: "medium",
  },
];

export function getResolvedDependencies() {
  return consultantDependencies.map((dependency) => ({
    ...dependency,
    from: getConsultant(dependency.fromId),
    to: getConsultant(dependency.toId),
    workstream: workstreams.find((workstream) => workstream.id === dependency.workstreamId),
  }));
}
