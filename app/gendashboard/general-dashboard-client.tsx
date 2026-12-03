"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { CSSProperties, FormEvent } from "react";
import Link from "next/link";
import {
  BarChart3,
  CalendarDays,
  ChevronRight,
  ClipboardList,
  GitBranch,
  LayoutDashboard,
  PanelLeftClose,
  PanelLeftOpen,
  RotateCcw,
  Search,
  Ticket,
  Users,
  UsersRound,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { BrandLogo } from "@/components/brand-logo";
import { consultants } from "@/lib/consultants";
import { readStoredLynchpinProfile } from "@/lib/lynchpin-profile-storage";

const SIDEBAR_KEY = "disas-sidebar-collapsed";

type Role = "manager" | "lynchpin";
type PageKey = "ov" | "ppl" | "ws" | "dep" | "lv" | "cap" | "isr";
type Domain = "all" | "pillar" | "client" | "ops";
type Band = "low" | "balanced" | "high" | "overwhelmed";
type OutputStatus = "ok" | "risk" | "delayed" | "done";
type LeaveStatus = "pending_manager" | "pending_hr" | "approved" | "declined";
type TicketStatus = "open" | "in_progress" | "resolved" | "closed";
type TicketCategory = "Pillar I" | "Pillar II" | "Pillar III" | "Admin" | "Comms" | "Finance" | "Institutional Stewardship";

type Person = {
  id: string;
  name: string;
  initials: string;
  role: string;
  color: string;
  team: boolean;
  scores: number[];
  domains: Exclude<Domain, "all">[];
  cap: number;
  status: "Active" | "On leave";
  skills: string[];
};

type Output = {
  id: string;
  name: string;
  domain: Exclude<Domain, "all">;
  owner: string;
  status: OutputStatus;
  due: string;
  score: number;
  activities: { name: string; done: boolean }[];
};

type Dependency = {
  provider: string;
  dependent: string;
  risk: "low" | "medium" | "high";
  work: string;
  note: string;
};

type Risk = Dependency["risk"];

type DependencyLink = {
  person: Person;
  deps: Dependency[];
  risk: Risk;
};

type DependencyColumnItem = {
  person: Person;
  deps: Dependency[];
  risk?: Risk;
};

type DependencyColumnModel = {
  title: string;
  hint?: string;
  items: DependencyColumnItem[];
  selectedId?: string;
  hiddenCircular: number;
};

type DependencyEdge = {
  id: string;
  d: string;
  sourceColumnIndex: number;
  itemIndex: number;
  risk: Risk;
  active: boolean;
};

type Leave = {
  id: string;
  p: string;
  type: string;
  s: string;
  e: string;
  st: LeaveStatus;
};

type Allocation = {
  id: string;
  person: string;
  output: string;
  hours: number;
};

type TicketItem = {
  id: string;
  p: string;
  a: string;
  c: TicketCategory;
  s: string;
  d: string;
  st: TicketStatus;
  o: string;
};

const weeks = ["12 Oct", "19 Oct", "26 Oct", "2 Nov", "9 Nov", "16 Nov"];
const teamIds = consultants.map((consultant) => consultant.id);
const meId = "zaki-james";
const managerId = "mercy-naitore";

const personProfiles: Record<string, {
  color: string;
  scores: number[];
  domains: Exclude<Domain, "all">[];
}> = {
  "maqc-eric-gitau": { color: "bg-red-900", scores: [22, 24, 23, 21, 20, 19], domains: ["pillar", "client", "ops"] },
  "waithira-kibinda": { color: "bg-zinc-700", scores: [17, 19, 20, 18, 16, 15], domains: ["ops", "pillar"] },
  "phelsia-achieng": { color: "bg-emerald-700", scores: [16, 18, 20, 17, 15, 14], domains: ["pillar", "client"] },
  "mutile-mwongo": { color: "bg-purple-700", scores: [34, 36, 33, 30, 27, 24], domains: ["client", "pillar"] },
  "awuor-ayiecho": { color: "bg-indigo-700", scores: [19, 22, 21, 24, 18, 16], domains: ["pillar", "client"] },
  "mercy-naitore": { color: "bg-neutral-900", scores: [24, 26, 22, 20, 21, 22], domains: ["pillar", "client", "ops"] },
  "kabutu-kelvin": { color: "bg-stone-700", scores: [20, 23, 27, 31, 29, 22], domains: ["ops", "client"] },
  "wanjiru-gitua": { color: "bg-teal-700", scores: [11, 13, 16, 18, 14, 12], domains: ["pillar", "ops"] },
  "nyawira-wachira": { color: "bg-amber-600", scores: [21, 25, 28, 26, 22, 18], domains: ["client", "ops"] },
  "shem-otina": { color: "bg-slate-900", scores: [18, 22, 24, 19, 16, 14], domains: ["pillar", "ops"] },
  "zaki-james": { color: "bg-dd-red", scores: [27, 31, 29, 24, 26, 35], domains: ["pillar", "client", "ops"] },
  "gabriel-mutua": { color: "bg-lime-700", scores: [23, 24, 26, 22, 20, 18], domains: ["pillar", "client"] },
  "victor-kimanthi": { color: "bg-cyan-700", scores: [20, 22, 25, 23, 21, 19], domains: ["client", "ops"] },
  "rasheed-mutaha-ndungu": { color: "bg-fuchsia-800", scores: [24, 27, 25, 26, 23, 21], domains: ["client", "pillar"] },
  "roy-kimathi": { color: "bg-sky-700", scores: [8, 12, 19, 22, 17, 13], domains: ["client", "ops"] },
};

const peopleSeed: Person[] = consultants.map((consultant) => {
  const profile = personProfiles[consultant.id] ?? { color: "bg-neutral-700", scores: [20, 20, 20, 20, 20, 20], domains: ["ops"] as Exclude<Domain, "all">[] };

  return {
    id: consultant.id,
    name: consultant.name,
    initials: consultant.initials,
    role: consultant.role,
    color: profile.color,
    team: true,
    scores: profile.scores,
    domains: profile.domains,
    cap: consultant.weeklyCapacityHours,
    status: consultant.status === "on_leave" ? "On leave" : "Active",
    skills: consultant.skills,
  };
});

const outputsSeed: Output[] = [
  makeOutput("portfolio-dashboard", "Portfolio dashboard rollout", "client", "zaki-james", "delayed", "14 Oct"),
  makeOutput("systems-sprint", "Strategy and systems sprint", "client", "mutile-mwongo", "delayed", "15 Oct"),
  makeOutput("disas-requirements", "DISAS requirements tracker", "pillar", "zaki-james", "risk", "16 Oct"),
  makeOutput("imm-workshop", "IMM pilot workshop", "client", "zaki-james", "risk", "20 Oct"),
  makeOutput("cost-recon", "Field cost reconciliation", "ops", "roy-kimathi", "ok", "22 Oct"),
  makeOutput("monthly-me", "Monthly M&E data submission", "ops", "shem-otina", "ok", "23 Oct"),
  makeOutput("q4-report", "Q4 donor reporting pack", "client", "", "risk", "27 Oct"),
  makeOutput("finance-review", "Public finance transparency review", "client", "phelsia-achieng", "ok", "28 Oct"),
  makeOutput("comms-deck", "Strategic communications deck - final", "client", "nyawira-wachira", "ok", "28 Oct"),
  makeOutput("board-pack", "Quarterly board pack", "ops", "kabutu-kelvin", "ok", "29 Oct"),
  makeOutput("knowledge-brief", "Knowledge architecture results brief", "pillar", "wanjiru-gitua", "ok", "30 Oct"),
  makeOutput("people-brief", "People and performance brief - draft 2", "pillar", "mercy-naitore", "ok", "3 Nov"),
  makeOutput("bcorp", "B-Corp recertification evidence", "ops", "kabutu-kelvin", "risk", "6 Nov"),
  makeOutput("investment-diagnostic", "Investment catalyst diagnostic", "pillar", "awuor-ayiecho", "ok", "10 Nov"),
];

const dependenciesSeed: Dependency[] = [
  { provider: "shem-otina", dependent: "zaki-james", risk: "high", work: "Visual system", note: "Portfolio dashboard visuals" },
  { provider: "shem-otina", dependent: "mercy-naitore", risk: "medium", work: "Portfolio graphics", note: "Board-ready diagrams" },
  { provider: "shem-otina", dependent: "mutile-mwongo", risk: "medium", work: "Workshop deck", note: "Systems sprint slides" },
  { provider: "shem-otina", dependent: "phelsia-achieng", risk: "low", work: "Policy layout", note: "Transparency review formatting" },
  { provider: "zaki-james", dependent: "nyawira-wachira", risk: "medium", work: "Client narrative", note: "Deck evidence" },
  { provider: "zaki-james", dependent: "wanjiru-gitua", risk: "low", work: "Research framing", note: "Knowledge brief synthesis" },
  { provider: "zaki-james", dependent: "roy-kimathi", risk: "high", work: "Field assumptions", note: "Cost reconciliation depends on field scope" },
  { provider: "mercy-naitore", dependent: "nyawira-wachira", risk: "medium", work: "Partnership decisions", note: "Comms sequence" },
  { provider: "mercy-naitore", dependent: "kabutu-kelvin", risk: "low", work: "Board pack inputs", note: "Review priorities" },
  { provider: "mutile-mwongo", dependent: "kabutu-kelvin", risk: "medium", work: "Client status", note: "Ops follow-through" },
  { provider: "mutile-mwongo", dependent: "roy-kimathi", risk: "medium", work: "Workshop logistics", note: "Field costs" },
  { provider: "phelsia-achieng", dependent: "wanjiru-gitua", risk: "low", work: "Evidence base", note: "Results brief" },
  { provider: "nyawira-wachira", dependent: "kabutu-kelvin", risk: "medium", work: "Comms deck", note: "Quarterly board material" },
  { provider: "wanjiru-gitua", dependent: "roy-kimathi", risk: "low", work: "Knowledge records", note: "Operations closeout" },
  { provider: "roy-kimathi", dependent: "kabutu-kelvin", risk: "high", work: "Ops records", note: "Board pack numbers" },
];

const leaveSeed: Leave[] = [
  { id: "l1", p: "zaki-james", type: "Annual", s: "18 Nov", e: "22 Nov", st: "approved" },
  { id: "l2", p: "wanjiru-gitua", type: "Study", s: "20 Oct", e: "21 Oct", st: "pending_manager" },
  { id: "l3", p: "roy-kimathi", type: "Sick", s: "14 Oct", e: "15 Oct", st: "pending_hr" },
  { id: "l4", p: "nyawira-wachira", type: "Annual", s: "2 Nov", e: "3 Nov", st: "pending_manager" },
];

const allocationsSeed: Allocation[] = [
  { id: "a1", person: "zaki-james", output: "Portfolio dashboard rollout", hours: 12 },
  { id: "a2", person: "zaki-james", output: "IMM pilot workshop", hours: 8 },
  { id: "a3", person: "zaki-james", output: "DISAS requirements tracker", hours: 7 },
  { id: "a4", person: "nyawira-wachira", output: "Strategic communications deck - final", hours: 14 },
  { id: "a5", person: "nyawira-wachira", output: "IMM pilot workshop", hours: 7 },
  { id: "a6", person: "wanjiru-gitua", output: "Knowledge architecture results brief", hours: 11 },
  { id: "a7", person: "roy-kimathi", output: "Field cost reconciliation", hours: 10 },
  { id: "a8", person: "mercy-naitore", output: "People and performance brief - draft 2", hours: 9 },
  { id: "a9", person: "mutile-mwongo", output: "Strategy and systems sprint", hours: 16 },
  { id: "a10", person: "kabutu-kelvin", output: "Quarterly board pack", hours: 12 },
  { id: "a11", person: "shem-otina", output: "Monthly M&E data submission", hours: 8 },
  { id: "a12", person: "phelsia-achieng", output: "Public finance transparency review", hours: 10 },
];

const ticketCategories: TicketCategory[] = ["Pillar I", "Pillar II", "Pillar III", "Admin", "Comms", "Finance", "Institutional Stewardship"];

const ticketsSeed: TicketItem[] = [
  { id: "t1", p: "zaki-james", a: "zaki-james", c: "Admin", s: "Laptop running slow", d: "Local dashboard work is lagging.", st: "in_progress", o: "8 Oct" },
  { id: "t2", p: "nyawira-wachira", a: "roy-kimathi", c: "Admin", s: "Workshop room setup", d: "Need projector and seating confirmed.", st: "open", o: "9 Oct" },
  { id: "t3", p: "mercy-naitore", a: "wanjiru-gitua", c: "Institutional Stewardship", s: "Travel approval follow-up", d: "Confirm logistics for field visit.", st: "resolved", o: "5 Oct" },
  { id: "t4", p: "phelsia-achieng", a: "zaki-james", c: "Pillar I", s: "Policy tracker sync is failing", d: "Airtable updates are not landing in the dashboard view.", st: "open", o: "Today" },
  { id: "t5", p: "wanjiru-gitua", a: "zaki-james", c: "Admin", s: "Knowledge base permissions", d: "New evidence folders need role-based access.", st: "open", o: "2 days ago" },
];

const pages: Array<{ key: PageKey; label: string; icon: LucideIcon }> = [
  { key: "ov", label: "Overview", icon: LayoutDashboard },
  { key: "ppl", label: "Lynchpins", icon: UsersRound },
  { key: "ws", label: "Workstreams", icon: BarChart3 },
  { key: "dep", label: "Dependencies", icon: GitBranch },
  { key: "lv", label: "Leave", icon: CalendarDays },
  { key: "cap", label: "Capacity", icon: ClipboardList },
  { key: "isr", label: "ISR tickets", icon: Ticket },
];

const domainLabels: Record<Domain, string> = {
  all: "All work",
  pillar: "Pillar",
  client: "Client",
  ops: "Internal Ops",
};

const riskRank: Record<Risk, number> = { low: 1, medium: 2, high: 3 };

const riskDotClass: Record<Risk, string> = {
  low: "bg-emerald-500",
  medium: "bg-amber-500",
  high: "bg-red-500",
};

const riskPillClass: Record<Risk, string> = {
  low: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300",
  medium: "bg-amber-100 text-amber-900 dark:bg-amber-950/40 dark:text-amber-300",
  high: "bg-red-100 text-red-800 dark:bg-red-950/40 dark:text-red-300",
};

function makeOutput(id: string, name: string, domain: Exclude<Domain, "all">, owner: string, status: OutputStatus, due: string): Output {
  return {
    id,
    name,
    domain,
    owner,
    status,
    due,
    score: 6,
    activities: ["Plan", "Draft", "Review"].map((name) => ({ name, done: status === "done" })),
  };
}

function band(score: number): Band {
  if (score <= 8) return "low";
  if (score <= 20) return "balanced";
  if (score <= 32) return "high";
  return "overwhelmed";
}

function bandLabel(value: Band) {
  return value === "low" ? "Low load" : value === "balanced" ? "Balanced" : value === "high" ? "High load" : "Overwhelmed";
}

function bandClass(value: Band) {
  if (value === "low") return "border-slate-200 bg-slate-100 text-slate-700 dark:border-neutral-700 dark:bg-neutral-900/50 dark:text-neutral-300";
  if (value === "balanced") return "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-300";
  if (value === "high") return "border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-300";
  return "border-red-200 bg-red-50 text-red-800 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-300";
}

function riskText(risk: Dependency["risk"]) {
  return risk === "high" ? "text-red-500" : risk === "medium" ? "text-amber-500" : "text-emerald-500";
}

function pluralPeople(count: number) {
  if (count === 0) return "No one relies on them";
  if (count === 1) return "1 person relies on them";
  return `${count} people rely on them`;
}

function firstName(name: string) {
  return name.split(" ")[0] ?? name;
}

function worstRisk(deps: Dependency[]): Risk {
  return deps.reduce<Risk>((worst, dep) => (riskRank[dep.risk] > riskRank[worst] ? dep.risk : worst), "low");
}

function addDependencyPair(map: Map<string, Map<string, Dependency[]>>, provider: string, dependent: string, dep: Dependency) {
  const nested = map.get(provider) ?? new Map<string, Dependency[]>();
  const deps = nested.get(dependent) ?? [];

  deps.push(dep);
  nested.set(dependent, deps);
  map.set(provider, nested);
}

function buildDependencyGraph() {
  const people = new Map(peopleSeed.map((person) => [person.id, person]));
  const downstream = new Map<string, Map<string, Dependency[]>>();
  const upstream = new Map<string, Map<string, Dependency[]>>();

  dependenciesSeed.forEach((dep) => {
    addDependencyPair(downstream, dep.provider, dep.dependent, dep);
    addDependencyPair(upstream, dep.dependent, dep.provider, dep);
  });

  function linksFrom(map: Map<string, Map<string, Dependency[]>>, id: string) {
    const nested = map.get(id);
    if (!nested) return [];

    return Array.from(nested.entries())
      .map<DependencyLink | null>(([personId, deps]) => {
        const person = people.get(personId);
        if (!person) return null;
        return { person, deps, risk: worstRisk(deps) };
      })
      .filter((link): link is DependencyLink => Boolean(link))
      .sort((a, b) => riskRank[b.risk] - riskRank[a.risk] || a.person.name.localeCompare(b.person.name));
  }

  const ranked = Array.from(people.values()).sort((a, b) => a.name.localeCompare(b.name));

  return {
    people,
    ranked,
    dependentsOf: (id: string) => linksFrom(downstream, id),
    providersOf: (id: string) => linksFrom(upstream, id),
  };
}

function statusLabel(status: OutputStatus) {
  return status === "ok" ? "On track" : status === "risk" ? "At risk" : status === "delayed" ? "Delayed" : "Completed";
}

function statusClass(status: OutputStatus | TicketStatus | LeaveStatus) {
  if (status === "delayed" || status === "declined") return "border-red-200 bg-red-50 text-red-800 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-300";
  if (status === "risk" || status === "pending_manager" || status === "pending_hr" || status === "in_progress") {
    return "border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-300";
  }
  if (status === "done" || status === "approved" || status === "resolved" || status === "closed" || status === "ok") {
    return "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-300";
  }
  return "border-neutral-200 bg-neutral-100 text-neutral-700 dark:border-neutral-700 dark:bg-neutral-900/50 dark:text-neutral-300";
}

function initialsOf(id: string) {
  return peopleSeed.find((person) => person.id === id)?.initials ?? "??";
}

function nameOf(id: string) {
  return peopleSeed.find((person) => person.id === id)?.name ?? "Unowned";
}

function visiblePerson(role: Role, id: string) {
  return role === "manager" ? teamIds.includes(id) || id === managerId : id === meId;
}

function todayLabel() {
  return new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short" }).format(new Date());
}

export default function GeneralDashboardClient({ initialRole }: { initialRole: Role }) {
  const [role, setRole] = useState<Role>(initialRole);
  const [page, setPage] = useState<PageKey>("ov");
  const [domain, setDomain] = useState<Domain>("all");
  const [attentionKind, setAttentionKind] = useState<string | null>(null);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [selectedHeat, setSelectedHeat] = useState({ person: meId, week: 0 });
  const [search, setSearch] = useState("");
  const [outputs, setOutputs] = useState(outputsSeed);
  const [leaves, setLeaves] = useState(leaveSeed);
  const [tickets, setTickets] = useState(ticketsSeed);
  const [leaveFormOpen, setLeaveFormOpen] = useState(false);
  const [ticketFormOpen, setTicketFormOpen] = useState(false);
  const [depStart, setDepStart] = useState("shem-otina");
  const [depChain, setDepChain] = useState<string[]>(["shem-otina"]);

  const isManager = role === "manager";
  const roleLabel = isManager ? "Manager view" : "Lynchpin view";
  const scopedIds = isManager ? teamIds : [meId];
  const scopedPeople = peopleSeed.filter((person) => scopedIds.includes(person.id));

  useEffect(() => {
    try {
      setSidebarCollapsed(window.localStorage.getItem(SIDEBAR_KEY) === "true");
    } catch {}
  }, []);

  function toggleSidebar() {
    setSidebarCollapsed((current) => {
      const next = !current;
      try {
        window.localStorage.setItem(SIDEBAR_KEY, String(next));
      } catch {}
      return next;
    });
  }

  const scopedOutputs = outputs.filter((output) => {
    if (domain !== "all" && output.domain !== domain) return false;
    if (isManager) return output.owner === "" || scopedIds.includes(output.owner);
    return output.owner === meId;
  });

  const attention = useMemo(() => {
    const items = [
      {
        id: "mutile-overload",
        kind: "overload",
        severity: "high",
        title: "Mutile is overloaded",
        detail: "Roy is downstream of Mutile's client work, so the team has exposure.",
        people: ["mutile-mwongo", "roy-kimathi"],
        domain: "client" as Domain | "*",
      },
      {
        id: "clash",
        kind: "clash",
        severity: "medium",
        title: "Three client deliverables land together",
        detail: "Phelsia, Nyawira and Zaki have client deadlines within 48 hours.",
        people: ["phelsia-achieng", "nyawira-wachira", "zaki-james"],
        domain: "client" as Domain | "*",
      },
      {
        id: "zaki-leave",
        kind: "leave",
        severity: "medium",
        title: "Zaki's leave overlaps his heaviest week",
        detail: "His 16 Nov week is forecast as overwhelmed and includes approved leave.",
        people: ["zaki-james"],
        domain: "*" as Domain | "*",
      },
    ];

    outputs
      .filter((output) => output.status === "delayed")
      .forEach((output) => {
        items.push({
          id: `delayed-${output.id}`,
          kind: "delayed",
          severity: "high",
          title: `${output.name} is delayed`,
          detail: `${output.owner ? nameOf(output.owner) : "No owner"} owns this output.`,
          people: output.owner ? [output.owner] : [],
          domain: output.domain,
        });
      });

    const approvals = leaves.filter((leave) => leave.st === "pending_manager" && teamIds.includes(leave.p));
    if (approvals.length) {
      items.push({
        id: "approvals",
        kind: "approvals",
        severity: "medium",
        title: `${approvals.length} leave approvals are waiting`,
        detail: approvals.map((leave) => nameOf(leave.p)).join(", "),
        people: approvals.map((leave) => leave.p),
        domain: "*",
      });
    }

    return items
      .filter((item) => item.people.some((id) => teamIds.includes(id)) || item.kind === "approvals")
      .filter((item) => domain === "all" || item.domain === "*" || item.domain === domain)
      .filter((item) => !attentionKind || item.kind === attentionKind)
      .sort((a, b) => (a.severity === b.severity ? 0 : a.severity === "high" ? -1 : 1));
  }, [attentionKind, domain, leaves, outputs]);

  const counts = {
    overload: 1,
    delayed: outputs.filter((output) => output.status === "delayed" && (teamIds.includes(output.owner) || output.owner === "mutile-mwongo")).length,
    approvals: leaves.filter((leave) => leave.st === "pending_manager" && teamIds.includes(leave.p)).length,
  };

  const title = page === "ov" && !isManager ? "Team" : pages.find((item) => item.key === page)?.label ?? "Overview";
  const subtitle =
    page === "ov" && isManager
      ? "All 15 DD lynchpins - week of 12 Oct 2026"
      : page === "ov"
        ? "The general picture, without project details - week of 12 Oct 2026"
        : page === "ppl"
          ? "People, skills and capacity"
          : page === "ws"
            ? "Outputs and their activities"
            : page === "dep"
              ? "Click a person to see who depends on them"
              : page === "lv"
                ? "Requests and the two-stage approval"
                : page === "cap"
                  ? "Hours allocated against each person"
                  : "Internal service requests";

  function switchRole(nextRole: Role) {
    setRole(nextRole);
    setAttentionKind(null);
    setDomain("all");
    setSelectedHeat({ person: nextRole === "manager" ? meId : meId, week: 0 });
  }

  function approveLeave(id: string) {
    setLeaves((current) => current.map((leave) => (leave.id === id ? { ...leave, st: "pending_hr" } : leave)));
  }

  function declineLeave(id: string) {
    setLeaves((current) => current.map((leave) => (leave.id === id ? { ...leave, st: "declined" } : leave)));
  }

  function createLeaveRequest(request: Pick<Leave, "p" | "type" | "s" | "e">) {
    setLeaves((current) => [{ id: `l-${Date.now()}`, ...request, st: "pending_manager" }, ...current]);
  }

  function updateOutputStatus(id: string, status: OutputStatus) {
    setOutputs((current) => current.map((output) => (output.id === id ? { ...output, status } : output)));
  }

  function createTicket(request: Pick<TicketItem, "p" | "a" | "c" | "s" | "d">) {
    setTickets((current) => [{ id: `t-${Date.now()}`, ...request, st: "open", o: todayLabel() }, ...current]);
  }

  function updateTicketStatus(id: string, status: TicketStatus) {
    setTickets((current) => current.map((ticket) => (ticket.id === id ? { ...ticket, st: status } : ticket)));
  }

  return (
    <main className="min-h-screen bg-[var(--bg)] text-[var(--ink)]">
      <aside
        className={`fixed inset-y-0 left-0 z-20 hidden border-r transition-all duration-200 lg:block ${
          sidebarCollapsed
            ? "w-12 border-neutral-900 bg-neutral-950 px-2 py-3 text-white"
            : "w-64 border-[var(--rule)] bg-[var(--panel)] px-4 py-5"
        }`}
      >
        <div className="flex h-full flex-col">
          <div className={`flex items-center ${sidebarCollapsed ? "justify-center" : "justify-between gap-3"}`}>
            {sidebarCollapsed ? null : (
              <Link href="/gendashboard" className="flex min-w-0 items-center gap-3">
                <BrandLogo />
                <span className="min-w-0">
                  <span className="block text-sm font-semibold">DISAS</span>
                  <span className="block truncate text-xs text-[var(--ink-faint)]">General dashboard</span>
                </span>
              </Link>
            )}

            <button
              type="button"
              onClick={toggleSidebar}
              className={`flex size-8 items-center justify-center rounded transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-dd-red ${
                sidebarCollapsed ? "text-white hover:bg-white/10" : "border border-[var(--rule)] text-[var(--ink-soft)] hover:bg-[var(--panel-2)]"
              }`}
              aria-label={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
              title={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
            >
              {sidebarCollapsed ? <PanelLeftOpen className="size-4" aria-hidden="true" /> : <PanelLeftClose className="size-4" aria-hidden="true" />}
            </button>
          </div>

          <nav className={sidebarCollapsed ? "mt-6 space-y-2" : "mt-8 space-y-1"}>
            {pages.map((item) => {
              const Icon = item.icon;
              const active = page === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setPage(item.key)}
                  className={`flex items-center rounded text-sm font-medium transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-dd-red ${
                    sidebarCollapsed
                      ? `size-8 justify-center ${active ? "bg-dd-red text-white" : "text-neutral-300 hover:bg-white/10 hover:text-white"}`
                      : `w-full gap-3 px-3 py-2 ${active ? "bg-[var(--panel-2)] text-[var(--ink)]" : "text-[var(--ink-soft)] hover:bg-[var(--panel-2)] hover:text-[var(--ink)]"}`
                  }`}
                  title={sidebarCollapsed ? item.label : undefined}
                >
                  <Icon className="size-4 shrink-0" aria-hidden="true" />
                  {sidebarCollapsed ? <span className="sr-only">{item.label}</span> : item.label}
                </button>
              );
            })}
          </nav>
          <div className="flex-1" />
          {sidebarCollapsed ? (
            <div className="flex justify-center">
              <Link
                href="/consultants?view=profile"
                title="Open my consultant profile"
                className="rounded-full border border-white/10 p-1 transition hover:border-white/25 hover:bg-white/10"
              >
                <Avatar id={meId} />
                <span className="sr-only">Open my consultant profile</span>
              </Link>
            </div>
          ) : (
            <Link href="/consultants?view=profile" className="flex items-center gap-3 rounded-[14px] border border-[var(--rule)] bg-[var(--panel-2)] p-3 shadow-sm transition hover:border-[var(--rule-strong)] hover:bg-[var(--panel)] hover:shadow-[var(--shadow)]">
              <Avatar id={meId} />
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold">{roleLabel}</p>
                <p className="truncate text-xs text-[var(--ink-faint)]">Open my profile</p>
              </div>
            </Link>
          )}
        </div>
      </aside>

      <div className={sidebarCollapsed ? "min-h-screen transition-all duration-200 lg:pl-12" : "min-h-screen transition-all duration-200 lg:pl-64"}>
        <header className="sticky top-0 z-10 border-b border-[var(--rule)] bg-[var(--panel)] py-3 pl-4 pr-16 backdrop-blur lg:pl-8 lg:pr-20">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="min-w-0">
              <p className="text-xs font-semibold uppercase tracking-wider text-dd-red">General dashboard</p>
              <h1 className="mt-1 text-2xl font-semibold tracking-tight">{title}</h1>
              <p className="mt-1 text-sm text-[var(--ink-soft)]">{subtitle}</p>
            </div>
            {initialRole === "manager" ? (
              <div className="rounded-lg border border-[var(--rule)] bg-[var(--panel-2)] p-1">
                {(["manager", "lynchpin"] as Role[]).map((item) => (
                  <button
                    key={item}
                    type="button"
                    onClick={() => switchRole(item)}
                    className={`rounded px-3 py-2 text-sm font-medium transition ${
                      role === item ? "bg-[var(--panel)] text-[var(--ink)] shadow-sm" : "text-[var(--ink-soft)] hover:text-[var(--ink)]"
                    }`}
                  >
                    {item === "manager" ? "Manager" : "Lynchpin"}
                  </button>
                ))}
              </div>
            ) : null}
          </div>
        </header>

        <nav className="flex gap-1 overflow-x-auto border-b border-[var(--rule)] bg-[var(--panel)] p-3 lg:hidden">
          {pages.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => setPage(item.key)}
                className={`flex size-10 shrink-0 items-center justify-center rounded border transition ${
                  page === item.key ? "border-neutral-900 bg-neutral-900 text-white" : "border-[var(--rule)] bg-[var(--panel)] text-[var(--ink-soft)]"
                }`}
                title={item.label}
              >
                <Icon className="size-4" aria-hidden="true" />
                <span className="sr-only">{item.label}</span>
              </button>
            );
          })}
        </nav>

        {isManager && page === "ov" ? (
          <div className="border-b border-[var(--rule)] bg-[var(--panel)] px-4 py-3 lg:px-8">
            <DomainChips value={domain} setValue={setDomain} />
          </div>
        ) : null}

        <div className="min-h-[calc(100vh-92px)] bg-[radial-gradient(circle,rgba(28,24,21,0.07)_1px,transparent_1px)] p-4 [background-size:20px_20px] dark:bg-none lg:p-8">
          {page === "ov" && isManager ? (
            <ManagerOverview
              attention={attention}
              attentionKind={attentionKind}
              counts={counts}
              domain={domain}
              outputs={outputs}
              selectedHeat={selectedHeat}
              setAttentionKind={setAttentionKind}
              setDomain={setDomain}
              setPage={setPage}
              setSelectedHeat={setSelectedHeat}
            />
          ) : page === "ov" ? (
            <LynchpinTeamView
              outputs={outputs}
              leaves={leaves}
              requestLeave={() => {
                setLeaveFormOpen(true);
                setPage("lv");
              }}
              setPage={setPage}
            />
          ) : page === "ppl" ? (
            <PeoplePage role={role} outputs={outputs} search={search} setSearch={setSearch} />
          ) : page === "ws" ? (
            <WorkstreamsPage role={role} outputs={scopedOutputs} updateOutputStatus={updateOutputStatus} domain={domain} setDomain={setDomain} />
          ) : page === "dep" ? (
            <DependenciesPage role={role} outputs={outputs} depStart={depStart} depChain={depChain} setDepStart={setDepStart} setDepChain={setDepChain} />
          ) : page === "lv" ? (
            <LeavePage
              role={role}
              leaves={leaves.filter((leave) => (isManager ? scopedIds.includes(leave.p) : leave.p === meId))}
              people={scopedPeople}
              formOpen={leaveFormOpen}
              setFormOpen={setLeaveFormOpen}
              createLeaveRequest={createLeaveRequest}
              approveLeave={approveLeave}
              declineLeave={declineLeave}
            />
          ) : page === "cap" ? (
            <CapacityPage role={role} allocations={allocationsSeed.filter((allocation) => scopedIds.includes(allocation.person))} people={scopedPeople} />
          ) : (
            <ISRPage
              role={role}
              tickets={tickets.filter((ticket) => scopedIds.includes(ticket.p) || scopedIds.includes(ticket.a))}
              people={scopedPeople}
              allPeople={peopleSeed}
              formOpen={ticketFormOpen}
              setFormOpen={setTicketFormOpen}
              createTicket={createTicket}
              updateTicketStatus={updateTicketStatus}
            />
          )}
        </div>
      </div>
    </main>
  );
}

function DomainChips({ value, setValue }: { value: Domain; setValue: (value: Domain) => void }) {
  return (
    <div className="flex flex-wrap gap-2">
      {(Object.keys(domainLabels) as Domain[]).map((domain) => (
        <button
          key={domain}
          type="button"
          onClick={() => setValue(value === domain ? "all" : domain)}
          className={`rounded-full border px-3 py-1.5 text-xs font-medium transition ${
            value === domain ? "border-neutral-900 bg-neutral-900 text-white" : "border-neutral-200 bg-white text-neutral-600 hover:border-neutral-300"
          }`}
        >
          {domainLabels[domain]}
        </button>
      ))}
    </div>
  );
}

function ManagerOverview({
  attention,
  attentionKind,
  counts,
  domain,
  outputs,
  selectedHeat,
  setAttentionKind,
  setDomain,
  setPage,
  setSelectedHeat,
}: {
  attention: Array<{ id: string; kind: string; severity: string; title: string; detail: string; people: string[]; domain: Domain | "*" }>;
  attentionKind: string | null;
  counts: { overload: number; delayed: number; approvals: number };
  domain: Domain;
  outputs: Output[];
  selectedHeat: { person: string; week: number };
  setAttentionKind: (kind: string | null) => void;
  setDomain: (domain: Domain) => void;
  setPage: (page: PageKey) => void;
  setSelectedHeat: (value: { person: string; week: number }) => void;
}) {
  const teamPeople = peopleSeed.filter((person) => teamIds.includes(person.id) && (domain === "all" || person.domains.includes(domain)));
  const selectedPerson = peopleSeed.find((person) => person.id === selectedHeat.person) ?? peopleSeed[1];
  const owned = outputs.filter((output) => output.owner === selectedPerson.id).slice(0, 4);
  const delayed = outputs.filter((output) => output.status === "delayed" && (teamIds.includes(output.owner) || output.owner === "mutile-mwongo"));

  return (
    <div className="space-y-5">
      <section className="rounded-xl border border-neutral-200 bg-white p-4">
        <p className="text-sm leading-6 text-neutral-700">
          <StatusCount label={`${counts.overload} person is overloaded`} active={attentionKind === "overload"} onClick={() => setAttentionKind(attentionKind === "overload" ? null : "overload")} />
          {", "}
          <StatusCount label={`${counts.delayed} outputs are delayed`} active={attentionKind === "delayed"} onClick={() => setAttentionKind(attentionKind === "delayed" ? null : "delayed")} />
          {" and "}
          <StatusCount label={`${counts.approvals} approvals are waiting`} active={attentionKind === "approvals"} onClick={() => setAttentionKind(attentionKind === "approvals" ? null : "approvals")} />
          {attentionKind ? (
            <>
              {" "}
              <button type="button" onClick={() => setAttentionKind(null)} className="font-medium text-dd-red">
                clear
              </button>
            </>
          ) : null}
          .
        </p>
      </section>

      <section className="grid gap-5 min-[1060px]:grid-cols-[minmax(0,1fr)_340px]">
        <div className="space-y-5">
          <section className="rounded-xl border border-neutral-200 bg-white">
            <div className="border-b border-neutral-200 p-4">
              <h2 className="text-lg font-semibold">Needs attention</h2>
              <p className="text-sm text-neutral-500">Ranked risks across all 15 lynchpins</p>
            </div>
            <div className="divide-y divide-neutral-200">
              {attention.map((item) => (
                <article key={item.id} className="grid gap-3 p-4 sm:grid-cols-[4px_1fr_auto]">
                  <span className={`rounded-full ${item.severity === "high" ? "bg-dd-red" : "bg-dd-orange"}`} />
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-md bg-neutral-100 px-2 py-0.5 text-xs font-medium text-neutral-600">{item.kind}</span>
                      <h3 className="text-sm font-semibold">{item.title}</h3>
                    </div>
                    <p className="mt-1 text-sm leading-6 text-neutral-600">{item.detail}</p>
                    <div className="mt-2 flex -space-x-2">
                      {item.people.slice(0, 4).map((id) => (
                        <Avatar key={id} id={id} />
                      ))}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setPage(item.kind === "approvals" || item.kind === "leave" ? "lv" : item.kind === "delayed" ? "dep" : item.kind === "overload" ? "cap" : "ws")}
                    className="self-start rounded-md border border-neutral-200 px-2.5 py-1.5 text-xs font-medium transition hover:bg-neutral-50"
                  >
                    Open
                  </button>
                </article>
              ))}
            </div>
          </section>

          <section className="rounded-xl border border-neutral-200 bg-white p-4">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 className="text-lg font-semibold">Who is carrying what</h2>
                <p className="text-sm text-neutral-500">Six-week load forecast</p>
              </div>
              <div className="flex flex-wrap gap-2 text-xs text-neutral-500">
                {(["low", "balanced", "high", "overwhelmed"] as Band[]).map((item) => (
                  <span key={item} className={`rounded-full border px-2 py-1 ${bandClass(item)}`}>{bandLabel(item)}</span>
                ))}
              </div>
            </div>
            <div className="mt-4 overflow-x-auto">
              <div className="min-w-[620px] space-y-2">
                <div className="grid grid-cols-[160px_repeat(6,1fr)] gap-2 text-xs font-medium text-neutral-500">
                  <span />
                  {weeks.map((week) => (
                    <span key={week}>{week}</span>
                  ))}
                </div>
                {teamPeople.map((person) => (
                  <div key={person.id} className="grid grid-cols-[160px_repeat(6,1fr)] gap-2">
                    <button type="button" onClick={() => setSelectedHeat({ person: person.id, week: 0 })} className="flex items-center gap-2 rounded-lg border border-neutral-200 bg-white px-2 text-left">
                      <Avatar id={person.id} />
                      <span className="truncate text-sm font-medium">{person.name}</span>
                    </button>
                    {person.scores.map((score, index) => (
                      <button
                        key={`${person.id}-${weeks[index]}`}
                        type="button"
                        onClick={() => setSelectedHeat({ person: person.id, week: index })}
                        className={`h-10 rounded-lg border text-sm font-semibold ${bandClass(band(score))} ${selectedHeat.person === person.id && selectedHeat.week === index ? "ring-2 ring-dd-red" : ""}`}
                      >
                        {score}
                      </button>
                    ))}
                  </div>
                ))}
              </div>
            </div>
            <div className="mt-4 rounded-lg border border-neutral-200 bg-neutral-50 p-4">
              <div className="flex items-center gap-3">
                <Avatar id={selectedPerson.id} />
                <div>
                  <p className="font-semibold">{selectedPerson.name}</p>
                  <p className="text-sm text-neutral-500">
                    {weeks[selectedHeat.week]}: {selectedPerson.scores[selectedHeat.week]} - {bandLabel(band(selectedPerson.scores[selectedHeat.week]))}
                  </p>
                </div>
              </div>
              <div className="mt-3 grid gap-2 sm:grid-cols-2">
                {owned.length ? owned.map((output) => <OutputMini key={output.id} output={output} />) : <p className="text-sm text-neutral-500">No owned outputs in this view.</p>}
              </div>
            </div>
          </section>
        </div>

        <aside className="space-y-5">
          <section className="rounded-xl border border-neutral-200 bg-white p-4">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-neutral-500">Where the work sits</h2>
            <div className="mt-3 space-y-3">
              {(["pillar", "client", "ops"] as const).map((item) => {
                const rows = outputs.filter((output) => teamIds.includes(output.owner) && output.domain === item && output.status !== "done");
                const ok = rows.filter((row) => row.status === "ok").length;
                const risk = rows.filter((row) => row.status === "risk").length;
                const late = rows.filter((row) => row.status === "delayed").length;
                return (
                  <button key={item} type="button" onClick={() => setDomain(domain === item ? "all" : item)} className="w-full rounded-lg border border-neutral-200 p-3 text-left transition hover:bg-neutral-50">
                    <div className="flex items-center justify-between">
                      <p className="text-sm font-semibold">{domainLabels[item]}</p>
                      <span className="text-xs text-neutral-500">{rows.length} open</span>
                    </div>
                    <StackedBar ok={ok} risk={risk} late={late} />
                    <p className="mt-2 text-xs text-neutral-500">{ok} on track - {risk} at risk - {late} delayed</p>
                  </button>
                );
              })}
            </div>
          </section>

          <section className="rounded-xl border border-neutral-200 bg-white p-4">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-neutral-500">Dependency risk</h2>
            <div className="mt-3 space-y-3">
              {dependenciesSeed
                .filter((dep) => teamIds.includes(dep.dependent) || teamIds.includes(dep.provider))
                .slice(0, 3)
                .map((dep) => (
                  <div key={`${dep.provider}-${dep.dependent}`} className="rounded-lg border border-neutral-200 p-3">
                    <p className="text-sm font-semibold">{nameOf(dep.provider)} feeds {nameOf(dep.dependent)}</p>
                    <p className={`mt-1 text-xs font-medium ${riskText(dep.risk)}`}>{dep.risk} risk</p>
                  </div>
                ))}
              <button type="button" onClick={() => setPage("dep")} className="text-sm font-medium text-dd-red">Open map -&gt;</button>
            </div>
          </section>

          <section className="rounded-xl border border-neutral-200 bg-white p-4">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-neutral-500">Coming up</h2>
            <div className="mt-3 space-y-3">
              {delayed.concat(outputs.filter((output) => output.status !== "done")).slice(0, 5).map((output) => (
                <OutputMini key={output.id} output={output} />
              ))}
            </div>
          </section>
        </aside>
      </section>
    </div>
  );
}

function LynchpinTeamView({ outputs, leaves, requestLeave, setPage }: { outputs: Output[]; leaves: Leave[]; requestLeave: () => void; setPage: (page: PageKey) => void }) {
  const open = outputs.filter((output) => output.status !== "done").length;
  const risk = outputs.filter((output) => output.status === "risk" || output.status === "delayed").length;
  const outSoon = leaves.filter((leave) => leave.st === "approved").length;
  const ordered = [...peopleSeed].sort((a, b) => a.name.localeCompare(b.name));

  return (
    <div className="space-y-5">
      <section className="rounded-xl border border-neutral-200 bg-white p-4">
        <p className="text-sm leading-6 text-neutral-700">
          Hi Zaki. The team has <strong>{open}</strong> open outputs, <strong>{risk}</strong> are at risk or delayed, and <strong>{outSoon}</strong> people are out soon.
        </p>
      </section>

      <section className="grid gap-5 min-[980px]:grid-cols-[1fr_340px]">
        <div className="rounded-xl border border-neutral-200 bg-white">
          <div className="border-b border-neutral-200 p-4">
            <h2 className="text-lg font-semibold">How the team is doing</h2>
            <p className="text-sm text-neutral-500">Exact scores stay private; three bars means stretched.</p>
          </div>
          <div className="divide-y divide-neutral-200">
            {ordered.map((person) => {
              const mine = person.id === meId;
              const currentBand = band(person.scores[0]);
              const soft = person.scores[0] <= 8 ? "Has room" : person.scores[0] <= 20 ? "Steady" : "Stretched";
              const bars = soft === "Has room" ? 1 : soft === "Steady" ? 2 : 3;
              return (
                <div key={person.id} className="grid gap-3 p-4 sm:grid-cols-[1fr_170px]">
                  <div className="flex min-w-0 items-center gap-3">
                    <Avatar id={person.id} />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold">{person.name} {mine ? <span className="text-neutral-500">(you)</span> : null}</p>
                      <p className="truncate text-xs text-neutral-500">{person.role}</p>
                    </div>
                  </div>
                  {mine ? (
                    <span className={`self-center rounded-full border px-2.5 py-1 text-xs font-medium ${bandClass(currentBand)}`}>{person.scores[0]} - {bandLabel(currentBand)}</span>
                  ) : (
                    <span className="flex items-center gap-2 self-center">
                      <span className="text-xs font-medium text-neutral-500">{soft}</span>
                      <span className="flex gap-1">
                        {[1, 2, 3].map((bar) => (
                          <span key={bar} className={`h-5 w-2 rounded-full ${bar <= bars ? "bg-dd-orange" : "bg-neutral-200"}`} />
                        ))}
                      </span>
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        <aside className="space-y-5">
          <section className="rounded-xl border border-neutral-200 bg-white p-4">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-neutral-500">My week</h2>
            <span className={`mt-3 inline-flex rounded-full border px-2.5 py-1 text-xs font-medium ${bandClass(band(27))}`}>27 - High load</span>
            <p className="mt-3 text-sm leading-6 text-neutral-600">You are stretched this week. If this holds, talk to Mercy before it tips into overwhelmed.</p>
            <div className="mt-3 space-y-2">
              {outputs.filter((output) => output.owner === meId).map((output) => <OutputMini key={output.id} output={output} />)}
            </div>
            <div className="mt-4 flex gap-2">
              <button type="button" onClick={requestLeave} className="rounded-md border border-neutral-200 px-3 py-2 text-sm font-medium">Request leave</button>
              <button type="button" onClick={() => setPage("ws")} className="rounded-md bg-neutral-900 px-3 py-2 text-sm font-medium text-white">My outputs</button>
            </div>
          </section>

          <section className="rounded-xl border border-neutral-200 bg-white p-4">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-neutral-500">Out in the next six weeks</h2>
            <div className="mt-3 space-y-2">
              {leaves.filter((leave) => leave.st === "approved").map((leave) => (
                <p key={leave.id} className="text-sm text-neutral-600">{nameOf(leave.p)}: {leave.s} to {leave.e}</p>
              ))}
            </div>
          </section>
        </aside>
      </section>
    </div>
  );
}

function PeoplePage({ role, outputs, search, setSearch }: { role: Role; outputs: Output[]; search: string; setSearch: (value: string) => void }) {
  const rows = peopleSeed
    .filter((person) => `${person.name} ${person.role}`.toLowerCase().includes(search.toLowerCase()))
    .sort((a, b) => a.name.localeCompare(b.name));

  return (
    <div className="space-y-4">
      <div className="relative max-w-md">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-neutral-400" aria-hidden="true" />
        <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search people" className="w-full rounded-lg border border-neutral-200 bg-white py-2 pl-9 pr-3 text-sm outline-none focus:border-dd-red" />
      </div>
      <section className="grid gap-4 xl:grid-cols-2">
        {rows.map((person) => {
          const full = visiblePerson(role, person.id);
          const owned = outputs.filter((output) => output.owner === person.id);
          const currentBand = band(person.scores[0]);
          const label = full ? `${person.scores[0]} - ${bandLabel(currentBand)}` : person.scores[0] <= 20 ? "Steady" : "Stretched";
          return (
            <article key={person.id} className="rounded-xl border border-neutral-200 bg-white p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 items-center gap-3">
                  <Avatar id={person.id} />
                  <div className="min-w-0">
                    <h2 className="truncate text-sm font-semibold">{person.name}</h2>
                    <p className="truncate text-xs text-neutral-500">{person.role}</p>
                  </div>
                </div>
                <span className={`rounded-full border px-2.5 py-1 text-xs font-medium ${bandClass(currentBand)}`}>{label}</span>
              </div>
              {full ? (
                <>
                  <p className="mt-4 text-sm text-neutral-600">{owned.length} outputs - {person.cap}h a week</p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {person.skills.map((skill) => <span key={skill} className="rounded-md bg-neutral-100 px-2 py-1 text-xs font-medium text-neutral-700">{skill}</span>)}
                  </div>
                </>
              ) : (
                <p className="mt-4 rounded-lg border border-neutral-200 bg-neutral-50 p-3 text-sm text-neutral-500">Output details are only visible to the people working on them.</p>
              )}
            </article>
          );
        })}
      </section>
    </div>
  );
}

function WorkstreamsPage({ role, outputs, updateOutputStatus, domain, setDomain }: { role: Role; outputs: Output[]; updateOutputStatus: (id: string, status: OutputStatus) => void; domain: Domain; setDomain: (domain: Domain) => void }) {
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <DomainChips value={domain} setValue={setDomain} />
        {role === "manager" ? <button type="button" className="rounded-lg bg-neutral-900 px-3 py-2 text-sm font-medium text-white">+ New output</button> : null}
      </div>
      <div className="overflow-hidden rounded-xl border border-neutral-200 bg-white">
        <table className="w-full min-w-[760px] text-left text-sm">
          <thead className="bg-neutral-50 text-xs uppercase tracking-wider text-neutral-500">
            <tr>
              <th className="px-4 py-3">Output</th>
              <th className="px-4 py-3">Domain</th>
              <th className="px-4 py-3">Owner</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Due</th>
              <th className="px-4 py-3">Activities</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-200">
            {outputs.map((output) => (
              <tr key={output.id}>
                <td className="px-4 py-3 font-medium">{output.name}</td>
                <td className="px-4 py-3">{domainLabels[output.domain]}</td>
                <td className="px-4 py-3">{output.owner ? nameOf(output.owner) : "No owner"}</td>
                <td className="px-4 py-3">
                  <select value={output.status} onChange={(event) => updateOutputStatus(output.id, event.target.value as OutputStatus)} className="rounded-md border border-neutral-200 bg-white px-2 py-1 text-xs">
                    <option value="ok">On track</option>
                    <option value="risk">At risk</option>
                    <option value="delayed">Delayed</option>
                    <option value="done">Completed</option>
                  </select>
                </td>
                <td className="px-4 py-3 text-neutral-600">{output.due}</td>
                <td className="px-4 py-3 text-neutral-600">{output.activities.filter((activity) => activity.done).length}/{output.activities.length}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function DependenciesPage({
  role,
  outputs,
  depStart,
  depChain,
  setDepStart,
  setDepChain,
}: {
  role: Role;
  outputs: Output[];
  depStart: string;
  depChain: string[];
  setDepStart: (id: string) => void;
  setDepChain: (ids: string[]) => void;
}) {
  const graph = useMemo(() => buildDependencyGraph(), []);
  const [animationFrom, setAnimationFrom] = useState(-1);
  const [edges, setEdges] = useState<DependencyEdge[]>([]);
  const innerRef = useRef<HTMLDivElement>(null);
  const nodeRefs = useRef(new Map<string, HTMLButtonElement>());
  const path = depChain;
  const focus = path.length ? graph.people.get(path[path.length - 1]) : undefined;

  const setNodeRef = useCallback((key: string, node: HTMLButtonElement | null) => {
    if (node) {
      nodeRefs.current.set(key, node);
    } else {
      nodeRefs.current.delete(key);
    }
  }, []);

  const columns = useMemo<DependencyColumnModel[]>(() => {
    const everyone: DependencyColumnModel = {
      title: "Everyone",
      hint: "Pick a person to see who relies on them",
      items: graph.ranked.map((person) => ({ person, deps: [] })),
      selectedId: path[0],
      hiddenCircular: 0,
    };

    const nextColumns = path.map<DependencyColumnModel>((personId, index) => {
      const person = graph.people.get(personId);
      const links = graph.dependentsOf(personId);
      const previousIds = new Set(path.slice(0, index + 1));
      const visible = links.filter((link) => !previousIds.has(link.person.id));
      const hiddenCircular = links.length - visible.length;

      return {
        title: person ? `Rely on ${person.name}` : "Rely on selected person",
        hint: visible.length ? `${visible.length} ${visible.length === 1 ? "person" : "people"}` : undefined,
        items: visible.map((link) => ({ person: link.person, deps: link.deps, risk: link.risk })),
        selectedId: path[index + 1],
        hiddenCircular,
      };
    });

    return [everyone, ...nextColumns];
  }, [graph, path]);

  const select = useCallback(
    (columnIndex: number, id: string) => {
      setAnimationFrom(columnIndex);
      if (columnIndex === 0) setDepStart(id);
      setDepChain([...path.slice(0, columnIndex), id]);
    },
    [path, setDepChain, setDepStart],
  );

  const selectBreadcrumb = useCallback(
    (index: number) => {
      setAnimationFrom(index);
      setDepChain(path.slice(0, index + 1));
    },
    [path, setDepChain],
  );

  const selectRoot = useCallback(
    (id: string) => {
      setAnimationFrom(-1);
      setDepStart(id);
      setDepChain([id]);
    },
    [setDepChain, setDepStart],
  );

  useLayoutEffect(() => {
    const inner = innerRef.current;
    if (!inner) return;

    function measure() {
      if (!innerRef.current) return;
      const innerRect = innerRef.current.getBoundingClientRect();
      const nextEdges: DependencyEdge[] = [];

      path.forEach((personId, index) => {
        const source = nodeRefs.current.get(`${index}:${personId}`);
        const nextColumn = columns[index + 1];
        if (!source || !nextColumn) return;

        const sourceRect = source.getBoundingClientRect();
        const x1 = sourceRect.right - innerRect.left;
        const y1 = sourceRect.top + sourceRect.height / 2 - innerRect.top;

        nextColumn.items.forEach((item, itemIndex) => {
          const target = nodeRefs.current.get(`${index + 1}:${item.person.id}`);
          if (!target || !item.risk) return;
          const targetRect = target.getBoundingClientRect();
          const x2 = targetRect.left - innerRect.left;
          const y2 = targetRect.top + targetRect.height / 2 - innerRect.top;
          const dx = Math.max(40, (x2 - x1) / 2);

          nextEdges.push({
            id: `${index}:${personId}:${item.person.id}`,
            d: `M ${x1} ${y1} C ${x1 + dx} ${y1}, ${x2 - dx} ${y2}, ${x2} ${y2}`,
            sourceColumnIndex: index,
            itemIndex,
            risk: item.risk,
            active: path[index + 1] === item.person.id,
          });
        });
      });

      setEdges(nextEdges);
    }

    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(inner);
    window.addEventListener("resize", measure);

    return () => {
      observer.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [columns, path]);

  function reset() {
    const root = graph.people.has(depStart) ? depStart : graph.ranked[0]?.id;
    if (!root) return;
    setAnimationFrom(-1);
    setDepChain([root]);
  }

  return (
    <section className="grid min-h-0 gap-4 xl:grid-cols-[minmax(0,1fr)_380px]">
      <div className="min-w-0 overflow-hidden rounded-xl border border-[var(--rule)] bg-[var(--panel)]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--rule)] px-5 py-3">
          <DependencyBreadcrumb path={path} graph={graph} selectBreadcrumb={selectBreadcrumb} />
          <div className="flex items-center gap-4">
            <RiskLegend />
            <button
              type="button"
              onClick={reset}
              className="inline-flex items-center gap-1.5 rounded-md border border-[var(--rule)] px-2.5 py-1.5 text-xs font-medium text-[var(--ink-soft)] transition hover:bg-[var(--panel-2)]"
            >
              <RotateCcw className="size-3.5" aria-hidden="true" />
              Reset
            </button>
          </div>
        </div>

        <div className="overflow-x-auto overflow-y-hidden overscroll-x-contain bg-[radial-gradient(circle,rgba(28,24,21,0.07)_1px,transparent_1px)] pb-2 [background-size:20px_20px] dark:bg-none">
          <div ref={innerRef} className="relative flex min-w-max items-start gap-20 px-8 pb-12 pt-8">
            <svg className="pointer-events-none absolute left-0 top-0 h-full min-h-full w-full min-w-full overflow-visible" aria-hidden="true">
              {edges.map((edge) => {
                const entering = edge.sourceColumnIndex >= animationFrom;

                return (
                  <g key={edge.id} className={riskText(edge.risk)}>
                    <path
                      d={edge.d}
                      pathLength={1}
                      className={`dependency-thread ${entering ? "dependency-thread-enter" : ""}`}
                      style={{ "--edge-index": edge.itemIndex } as CSSProperties}
                      fill="none"
                      stroke="currentColor"
                      strokeLinecap="round"
                      strokeWidth={edge.active ? 2.5 : 1.5}
                      opacity={edge.active ? 1 : 0.35}
                    />
                  </g>
                );
              })}
            </svg>

            {columns.map((column, columnIndex) => (
              <DependencyMapColumn
                key={`${columnIndex}:${column.title}`}
                column={column}
                columnIndex={columnIndex}
                graph={graph}
                selectedId={column.selectedId}
                setNodeRef={setNodeRef}
                select={select}
              />
            ))}
          </div>
        </div>
      </div>

      <DependencySidePanel role={role} outputs={outputs} graph={graph} focus={focus} selectRoot={selectRoot} />
    </section>
  );
}

function DependencyBreadcrumb({
  path,
  graph,
  selectBreadcrumb,
}: {
  path: string[];
  graph: ReturnType<typeof buildDependencyGraph>;
  selectBreadcrumb: (index: number) => void;
}) {
  if (!path.length) {
    return (
      <nav aria-label="Selected chain" className="text-sm text-neutral-500">
        Nothing selected
      </nav>
    );
  }

  return (
    <nav aria-label="Selected chain" className="flex flex-wrap items-center gap-1 text-sm">
      {path.map((id, index) => {
        const person = graph.people.get(id);
        const current = index === path.length - 1;

        return (
          <span key={id} className="inline-flex items-center gap-1">
            {index > 0 ? <ChevronRight className="size-4 text-neutral-300" aria-hidden="true" /> : null}
            <button
              type="button"
              onClick={() => selectBreadcrumb(index)}
              className={`rounded-md px-2 py-1 transition hover:bg-neutral-100 ${current ? "font-semibold text-neutral-900" : "text-neutral-500"}`}
            >
              {person?.name ?? "Unknown"}
            </button>
          </span>
        );
      })}
    </nav>
  );
}

function RiskLegend() {
  return (
    <div className="hidden items-center gap-3 sm:flex">
      {(["low", "medium", "high"] as Risk[]).map((risk) => (
        <span key={risk} className="inline-flex items-center gap-1.5 text-xs text-neutral-500">
          <span className={`size-2 rounded-full ${riskDotClass[risk]}`} />
          {risk}
        </span>
      ))}
    </div>
  );
}

function DependencyMapColumn({
  column,
  columnIndex,
  graph,
  selectedId,
  setNodeRef,
  select,
}: {
  column: DependencyColumnModel;
  columnIndex: number;
  graph: ReturnType<typeof buildDependencyGraph>;
  selectedId?: string;
  setNodeRef: (key: string, node: HTMLButtonElement | null) => void;
  select: (columnIndex: number, id: string) => void;
}) {
  const hasSelection = Boolean(selectedId);

  return (
    <div className="relative z-10 w-60 shrink-0">
      <div className="mb-3 px-1">
        <h3 className="text-sm font-semibold text-neutral-900">{column.title}</h3>
        {column.hint ? <p className="text-xs text-neutral-500">{column.hint}</p> : null}
      </div>

      {column.items.length ? (
        <ul className="space-y-2.5">
          {column.items.map((item) => {
            const selected = selectedId === item.person.id;
            const dependentCount = graph.dependentsOf(item.person.id).length;

            return (
              <li key={item.person.id}>
                <button
                  ref={(node) => setNodeRef(`${columnIndex}:${item.person.id}`, node)}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => select(columnIndex, item.person.id)}
                  className={`flex w-full items-center gap-3 rounded-xl border p-2.5 text-left transition-all ${
                    selected ? "border-neutral-900 bg-neutral-900 text-white shadow-lg" : `border-neutral-200 bg-white hover:border-neutral-400 ${hasSelection ? "opacity-80 hover:opacity-100" : ""}`
                  }`}
                >
                  <span className="relative shrink-0">
                    <span className={`flex size-10 items-center justify-center rounded-lg text-sm font-bold ${selected ? "bg-dd-red text-white" : "bg-neutral-100 text-neutral-800"}`}>
                      {item.person.initials}
                    </span>
                    {item.risk ? (
                      <span className={`absolute -right-1 -top-1 size-3 rounded-full border-2 ${selected ? "border-neutral-900" : "border-white dark:border-[var(--panel)]"} ${riskDotClass[item.risk]}`} title={`${item.risk} risk`} />
                    ) : null}
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-semibold">{item.person.name}</span>
                    <span className={`mt-1 flex items-center gap-1 text-xs ${selected ? "text-neutral-300" : "text-neutral-500"}`}>
                      <Users className="size-3" aria-hidden="true" />
                      <span className="truncate">{pluralPeople(dependentCount)}</span>
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      ) : columnIndex > 0 ? (
        <div className="rounded-xl border border-dashed border-neutral-300 bg-white/70 p-4 text-sm text-neutral-500">
          {column.hiddenCircular ? "Everyone who relies on this person is already in the chain above." : "Nobody relies on this person. This is the end of the chain."}
        </div>
      ) : null}

      {column.items.length && column.hiddenCircular ? <p className="mt-3 px-1 text-xs text-neutral-500">{column.hiddenCircular} already in the chain, so hidden.</p> : null}
    </div>
  );
}

function DependencySidePanel({
  role,
  outputs,
  graph,
  focus,
  selectRoot,
}: {
  role: Role;
  outputs: Output[];
  graph: ReturnType<typeof buildDependencyGraph>;
  focus?: Person;
  selectRoot: (id: string) => void;
}) {
  if (!focus) {
    return (
      <aside className="h-fit rounded-xl border border-neutral-200 bg-white p-5 xl:sticky xl:top-28">
        <p className="text-sm leading-6 text-neutral-600">Select a person on the map to see their dependencies.</p>
      </aside>
    );
  }

  const dependents = graph.dependentsOf(focus.id);
  const providers = graph.providersOf(focus.id);
  const owned = outputs.filter((output) => output.owner === focus.id);
  const dependentDeps = dependents.flatMap((link) => link.deps.map((dep) => ({ dep, person: link.person, risk: link.risk })));

  return (
    <aside className="h-fit rounded-xl border border-neutral-200 bg-white p-5 xl:sticky xl:top-28">
      <div className="flex items-start gap-3">
        <span className={`flex size-14 shrink-0 items-center justify-center rounded-xl text-lg font-bold text-white ${focus.color}`}>{focus.initials}</span>
        <div className="min-w-0">
          <h3 className="truncate text-lg font-semibold tracking-tight">{focus.name}</h3>
          <p className="mt-1 text-sm leading-5 text-neutral-500">
            {dependents.length} {dependents.length === 1 ? "person relies" : "people rely"} on them, and they rely on {providers.length}
          </p>
        </div>
      </div>

      {owned.length ? (
        <section className="mt-5">
          <h4 className="text-sm font-semibold">Owns</h4>
          <div className="mt-2 flex flex-wrap gap-2">
            {owned.map((output) => (
              <span key={output.id} className="rounded-md bg-neutral-100 px-2 py-1 text-xs font-medium text-neutral-700">
                {output.name}
              </span>
            ))}
          </div>
        </section>
      ) : null}

      <section className="mt-5">
        <h4 className="text-sm font-semibold">Relying on {firstName(focus.name)}</h4>
        <div className="mt-3 space-y-2">
          {dependentDeps.length ? (
            dependentDeps.map(({ dep, person, risk }) => (
              <article key={`${dep.provider}-${dep.dependent}-${dep.work}-${person.id}`} className="rounded-lg border border-neutral-200 p-3">
                <div className="flex items-center justify-between gap-3">
                  <p className="truncate text-sm font-semibold">{person.name}</p>
                  <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${riskPillClass[risk]}`}>{risk}</span>
                </div>
                <p className="mt-1 text-xs font-medium text-neutral-500">{dep.work}</p>
                <p className="mt-1 text-sm leading-6 text-neutral-600">{dep.note}</p>
              </article>
            ))
          ) : (
            <p className="text-sm text-neutral-500">Nobody yet.</p>
          )}
        </div>
      </section>

      <section className="mt-5">
        <div className="flex items-center justify-between gap-3">
          <h4 className="text-sm font-semibold">{firstName(focus.name)} relies on</h4>
          {role === "manager" ? <button className="text-sm font-medium text-dd-red">+ Add</button> : null}
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          {providers.length ? (
            providers.map((link) => (
              <button
                key={link.person.id}
                type="button"
                onClick={() => selectRoot(link.person.id)}
                className="inline-flex items-center gap-2 rounded-full border border-neutral-200 py-1 pl-1 pr-3 text-xs font-medium transition hover:border-neutral-400"
              >
                <span className={`flex size-6 items-center justify-center rounded-full text-[10px] font-bold text-white ${link.person.color}`}>{link.person.initials}</span>
                {link.person.name}
                <span className={`size-2 rounded-full ${riskDotClass[link.risk]}`} title={`${link.risk} risk`} />
              </button>
            ))
          ) : (
            <p className="text-sm text-neutral-500">Nobody. They work independently.</p>
          )}
        </div>
      </section>
    </aside>
  );
}

function LeavePage({
  role,
  leaves,
  people,
  formOpen,
  setFormOpen,
  createLeaveRequest,
  approveLeave,
  declineLeave,
}: {
  role: Role;
  leaves: Leave[];
  people: Person[];
  formOpen: boolean;
  setFormOpen: (open: boolean) => void;
  createLeaveRequest: (request: Pick<Leave, "p" | "type" | "s" | "e">) => void;
  approveLeave: (id: string) => void;
  declineLeave: (id: string) => void;
}) {
  const [personId, setPersonId] = useState(people[0]?.id ?? meId);
  const [leaveType, setLeaveType] = useState("Annual");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  useEffect(() => {
    if (!people.some((person) => person.id === personId)) {
      setPersonId(people[0]?.id ?? meId);
    }
  }, [people, personId]);

  function submitLeave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!startDate || !endDate) return;

    createLeaveRequest({
      p: role === "manager" ? personId : meId,
      type: leaveType,
      s: startDate,
      e: endDate,
    });
    setStartDate("");
    setEndDate("");
    setLeaveType("Annual");
    setFormOpen(false);
  }

  return (
    <section className="rounded-xl border border-neutral-200 bg-white p-4">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-lg font-semibold">Leave requests</h2>
        <button type="button" onClick={() => setFormOpen(true)} className="rounded-lg bg-neutral-900 px-3 py-2 text-sm font-medium text-white">+ New leave request</button>
      </div>
      {formOpen ? (
        <form onSubmit={submitLeave} className="mt-4 grid gap-3 rounded-lg border border-neutral-200 bg-neutral-50 p-4 md:grid-cols-2 xl:grid-cols-5">
          {role === "manager" ? (
            <label className="grid gap-1 text-xs font-medium text-neutral-500">
              Lynchpin
              <select value={personId} onChange={(event) => setPersonId(event.target.value)} className="rounded-md border border-neutral-200 bg-white px-3 py-2 text-sm text-neutral-900">
                {people.map((person) => (
                  <option key={person.id} value={person.id}>{person.name}</option>
                ))}
              </select>
            </label>
          ) : null}
          <label className="grid gap-1 text-xs font-medium text-neutral-500">
            Type
            <select value={leaveType} onChange={(event) => setLeaveType(event.target.value)} className="rounded-md border border-neutral-200 bg-white px-3 py-2 text-sm text-neutral-900">
              <option>Annual</option>
              <option>Sick</option>
              <option>Study</option>
              <option>Compassionate</option>
            </select>
          </label>
          <label className="grid gap-1 text-xs font-medium text-neutral-500">
            Start
            <input value={startDate} onChange={(event) => setStartDate(event.target.value)} placeholder="11 Oct" className="rounded-md border border-neutral-200 bg-white px-3 py-2 text-sm text-neutral-900 outline-none focus:border-dd-red" />
          </label>
          <label className="grid gap-1 text-xs font-medium text-neutral-500">
            End
            <input value={endDate} onChange={(event) => setEndDate(event.target.value)} placeholder="12 Oct" className="rounded-md border border-neutral-200 bg-white px-3 py-2 text-sm text-neutral-900 outline-none focus:border-dd-red" />
          </label>
          <div className="flex items-end gap-2">
            <button type="submit" className="rounded-md bg-neutral-900 px-3 py-2 text-sm font-medium text-white">Submit</button>
            <button type="button" onClick={() => setFormOpen(false)} className="rounded-md border border-neutral-200 px-3 py-2 text-sm font-medium">Cancel</button>
          </div>
        </form>
      ) : null}
      <div className="mt-4 overflow-x-auto">
        <table className="w-full min-w-[720px] text-left text-sm">
          <thead className="bg-neutral-50 text-xs uppercase tracking-wider text-neutral-500">
            <tr><th className="px-3 py-3">Lynchpin</th><th>Type</th><th>Dates</th><th>Status</th><th>Actions</th></tr>
          </thead>
          <tbody className="divide-y divide-neutral-200">
            {leaves.map((leave) => (
              <tr key={leave.id}>
                <td className="px-3 py-3 font-medium">{nameOf(leave.p)}</td>
                <td>{leave.type}</td>
                <td>{leave.s} to {leave.e}</td>
                <td><span className={`rounded-full border px-2.5 py-1 text-xs font-medium ${statusClass(leave.st)}`}>{leave.st.replace("_", " ")}</span></td>
                <td>
                  {role === "manager" && leave.st === "pending_manager" && teamIds.includes(leave.p) ? (
                    <span className="flex gap-2">
                      <button onClick={() => approveLeave(leave.id)} className="text-sm font-medium text-emerald-700">Approve</button>
                      <button onClick={() => declineLeave(leave.id)} className="text-sm font-medium text-dd-red">Decline</button>
                    </span>
                  ) : leave.st === "pending_hr" ? (
                    <span className="text-sm text-neutral-500">Waiting for HR</span>
                  ) : null}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function CapacityPage({ role, allocations, people }: { role: Role; allocations: Allocation[]; people: Person[] }) {
  return (
    <section className="grid gap-4 xl:grid-cols-2">
      {people.map((person) => {
        const rows = allocations.filter((allocation) => allocation.person === person.id);
        const total = rows.reduce((sum, row) => sum + row.hours, 0);
        const percent = Math.round((total / person.cap) * 100);
        return (
          <article key={person.id} className="rounded-xl border border-neutral-200 bg-white p-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3"><Avatar id={person.id} /><div><h2 className="font-semibold">{person.name}</h2><p className="text-sm text-neutral-500">{total} of {person.cap}h - {percent}%</p></div></div>
              {role === "manager" ? <button className="text-sm font-medium text-dd-red">+ Add allocation</button> : null}
            </div>
            <div className="mt-3 h-2 rounded bg-neutral-100"><span className={`block h-2 rounded ${percent > 100 ? "bg-dd-red" : percent > 85 ? "bg-dd-orange" : "bg-emerald-600"}`} style={{ width: `${Math.min(percent, 100)}%` }} /></div>
            <div className="mt-3 space-y-2">
              {rows.map((row) => <p key={row.id} className="flex justify-between rounded-lg bg-neutral-50 px-3 py-2 text-sm"><span>{row.output}</span><span>{row.hours}h</span></p>)}
            </div>
          </article>
        );
      })}
    </section>
  );
}

function ISRPage({
  role,
  tickets,
  people,
  allPeople,
  formOpen,
  setFormOpen,
  createTicket,
  updateTicketStatus,
}: {
  role: Role;
  tickets: TicketItem[];
  people: Person[];
  allPeople: Person[];
  formOpen: boolean;
  setFormOpen: (open: boolean) => void;
  createTicket: (request: Pick<TicketItem, "p" | "a" | "c" | "s" | "d">) => void;
  updateTicketStatus: (id: string, status: TicketStatus) => void;
}) {
  const [personId, setPersonId] = useState(people[0]?.id ?? meId);
  const [category, setCategory] = useState<TicketCategory>("Pillar I");
  const [assigneeId, setAssigneeId] = useState(meId);
  const [subject, setSubject] = useState("");
  const [detail, setDetail] = useState("");
  const assignee = allPeople.find((person) => person.id === assigneeId) ?? allPeople[0];
  const receivedTickets = tickets.filter((ticket) => ticket.a === meId);
  const sentTickets = tickets.filter((ticket) => ticket.p === meId);

  useEffect(() => {
    if (!people.some((person) => person.id === personId)) {
      setPersonId(people[0]?.id ?? meId);
    }
  }, [people, personId]);

  useEffect(() => {
    if (!allPeople.some((person) => person.id === assigneeId)) {
      setAssigneeId(allPeople[0]?.id ?? meId);
    }
  }, [allPeople, assigneeId]);

  function submitTicket(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!subject.trim()) return;

    createTicket({
      p: role === "manager" ? personId : meId,
      a: assigneeId,
      c: category,
      s: subject.trim(),
      d: detail.trim() || "No additional details provided.",
    });
    setSubject("");
    setDetail("");
    setCategory("Pillar I");
    setAssigneeId(meId);
    setFormOpen(false);
  }

  return (
    <section className="rounded-xl border border-[var(--rule)] bg-[var(--panel)] p-4 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-semibold">ISR tickets</h2>
        <button type="button" onClick={() => setFormOpen(true)} className="rounded-lg bg-neutral-900 px-3 py-2 text-sm font-medium text-white transition hover:bg-neutral-800 dark:bg-dd-red dark:hover:bg-red-700">+ New ticket</button>
      </div>
      {formOpen ? (
        <form onSubmit={submitTicket} className="mt-4 grid gap-4 rounded-xl border border-[var(--rule)] bg-[var(--panel-2)] p-4 md:grid-cols-2 xl:grid-cols-12">
          {role === "manager" ? (
            <label className="grid min-w-0 gap-1 text-xs font-medium text-[var(--ink-soft)] xl:col-span-3">
              Requestor
              <select value={personId} onChange={(event) => setPersonId(event.target.value)} className="w-full min-w-0 rounded-lg border border-[var(--rule)] bg-[var(--panel)] px-3 py-2 text-sm text-[var(--ink)] outline-none transition focus:border-dd-red">
                {people.map((person) => (
                  <option key={person.id} value={person.id}>{person.name}</option>
                ))}
              </select>
            </label>
          ) : null}
          <label className="grid min-w-0 gap-1 text-xs font-medium text-[var(--ink-soft)] xl:col-span-3">
            Service area
            <select value={category} onChange={(event) => setCategory(event.target.value as TicketCategory)} className="w-full min-w-0 rounded-lg border border-[var(--rule)] bg-[var(--panel)] px-3 py-2 text-sm text-[var(--ink)] outline-none transition focus:border-dd-red">
              {ticketCategories.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </label>
          <label className="grid min-w-0 gap-1 text-xs font-medium text-[var(--ink-soft)] xl:col-span-3">
            Specific person
            <select value={assigneeId} onChange={(event) => setAssigneeId(event.target.value)} className="w-full min-w-0 rounded-lg border border-[var(--rule)] bg-[var(--panel)] px-3 py-2 text-sm text-[var(--ink)] outline-none transition focus:border-dd-red">
              {allPeople.map((person) => (
                <option key={person.id} value={person.id}>
                  {person.name}
                </option>
              ))}
            </select>
          </label>
          <div className="min-w-0 rounded-lg border border-[var(--rule)] bg-[var(--panel)] px-3 py-2 xl:col-span-3">
            <p className="text-xs font-medium uppercase tracking-wider text-[var(--ink-soft)]">Going to</p>
            <p className="mt-1 truncate text-sm font-semibold text-[var(--ink)]">{assignee?.name ?? "Unassigned"}</p>
            <p className="mt-0.5 line-clamp-2 text-xs leading-5 text-[var(--ink-soft)]">{category} - {assignee?.role ?? "Choose a lynchpin"}</p>
          </div>
          <label className="grid min-w-0 gap-1 text-xs font-medium text-[var(--ink-soft)] md:col-span-2 xl:col-span-8">
            Subject
            <input value={subject} onChange={(event) => setSubject(event.target.value)} placeholder="What do you need?" className="w-full min-w-0 rounded-lg border border-[var(--rule)] bg-[var(--panel)] px-3 py-2 text-sm text-[var(--ink)] outline-none transition placeholder:text-[var(--ink-faint)] focus:border-dd-red" />
          </label>
          <label className="grid min-w-0 gap-1 text-xs font-medium text-[var(--ink-soft)] md:col-span-2 xl:col-span-8">
            Details
            <textarea value={detail} onChange={(event) => setDetail(event.target.value)} placeholder="Add useful context for the support team" rows={3} className="w-full min-w-0 resize-none rounded-lg border border-[var(--rule)] bg-[var(--panel)] px-3 py-2 text-sm text-[var(--ink)] outline-none transition placeholder:text-[var(--ink-faint)] focus:border-dd-red" />
          </label>
          <div className="flex items-end gap-2 md:col-span-2 xl:col-span-4">
            <button type="submit" className="rounded-lg bg-neutral-900 px-3 py-2 text-sm font-medium text-white transition hover:bg-neutral-800 dark:bg-dd-red dark:hover:bg-red-700">Create</button>
            <button type="button" onClick={() => setFormOpen(false)} className="rounded-lg border border-[var(--rule)] px-3 py-2 text-sm font-medium text-[var(--ink)] transition hover:bg-[var(--panel)]">Cancel</button>
          </div>
        </form>
      ) : null}

      <div className="mt-4 grid gap-4 xl:grid-cols-2">
        <TicketLane title="Received by me" subtitle="Requests assigned to your profile" tickets={receivedTickets} emptyText="No ISR tickets assigned to you." perspective="received" />
        <TicketLane title="Sent by me" subtitle="Requests you raised for other lynchpins" tickets={sentTickets} emptyText="You have not raised any ISR tickets yet." perspective="sent" />
      </div>

      <div className="mt-6 flex items-center justify-between gap-3">
        <h3 className="text-sm font-semibold uppercase tracking-wider text-[var(--ink-soft)]">All visible ISR tickets</h3>
        <span className="rounded-full border border-[var(--rule)] px-2.5 py-1 text-xs font-medium text-[var(--ink-soft)]">{tickets.length} total</span>
      </div>
      <div className="mt-4 overflow-x-auto">
        <table className="w-full min-w-[860px] text-left text-sm">
          <thead className="bg-[var(--panel-2)] text-xs uppercase tracking-wider text-[var(--ink-soft)]">
            <tr><th className="px-3 py-3">Subject</th><th>Requestor</th><th>Assigned to</th><th>Category</th><th>Status</th><th>Opened</th></tr>
          </thead>
          <tbody className="divide-y divide-[var(--rule)]">
            {tickets.map((ticket) => (
              <tr key={ticket.id}>
                <td className="px-3 py-3 font-medium">{ticket.s}</td>
                <td>{nameOf(ticket.p)}</td>
                <td>{nameOf(ticket.a)}</td>
                <td>{ticket.c}</td>
                <td>
                  {role === "manager" ? (
                    <select value={ticket.st} onChange={(event) => updateTicketStatus(ticket.id, event.target.value as TicketStatus)} className="rounded-md border border-neutral-200 bg-white px-2 py-1 text-xs">
                      <option value="open">Open</option>
                      <option value="in_progress">In progress</option>
                      <option value="resolved">Resolved</option>
                      <option value="closed">Closed</option>
                    </select>
                  ) : (
                    <span className={`rounded-full border px-2.5 py-1 text-xs font-medium ${statusClass(ticket.st)}`}>{ticket.st.replace("_", " ")}</span>
                  )}
                </td>
                <td>{ticket.o}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function TicketLane({
  title,
  subtitle,
  tickets,
  emptyText,
  perspective,
}: {
  title: string;
  subtitle: string;
  tickets: TicketItem[];
  emptyText: string;
  perspective: "received" | "sent";
}) {
  return (
    <section className="min-w-0 rounded-xl border border-[var(--rule)] bg-[var(--panel-2)] p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold">{title}</h3>
          <p className="mt-1 text-xs leading-5 text-[var(--ink-soft)]">{subtitle}</p>
        </div>
        <span className="rounded-full border border-[var(--rule)] bg-[var(--panel)] px-2.5 py-1 font-mono text-xs font-semibold text-[var(--ink)]">{tickets.length}</span>
      </div>

      <div className="mt-3 space-y-2.5">
        {tickets.length ? (
          tickets.map((ticket) => (
            <article key={ticket.id} className="rounded-lg border border-[var(--rule)] bg-[var(--panel)] p-3">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold">{ticket.s}</p>
                  <p className="mt-1 text-xs text-[var(--ink-soft)]">
                    {perspective === "received" ? `From ${nameOf(ticket.p)}` : `To ${nameOf(ticket.a)}`} - {ticket.c}
                  </p>
                </div>
                <span className={`shrink-0 rounded-full border px-2 py-0.5 text-xs font-medium ${statusClass(ticket.st)}`}>{ticket.st.replace("_", " ")}</span>
              </div>
              <p className="mt-2 line-clamp-2 text-xs leading-5 text-[var(--ink-soft)]">{ticket.d}</p>
            </article>
          ))
        ) : (
          <p className="rounded-lg border border-dashed border-[var(--rule)] bg-[var(--panel)] p-3 text-sm text-[var(--ink-soft)]">{emptyText}</p>
        )}
      </div>
    </section>
  );
}

function StatusCount({ label, active, onClick }: { label: string; active: boolean; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className={`font-semibold ${active ? "text-dd-red" : "text-neutral-900 dark:text-[var(--ink)]"}`}>
      {label}
    </button>
  );
}

function Avatar({ id }: { id: string }) {
  const person = peopleSeed.find((item) => item.id === id);
  const [storedProfile, setStoredProfile] = useState(readStoredLynchpinProfile);
  const photoUrl = id === meId ? storedProfile?.photoUrl : undefined;

  useEffect(() => {
    if (id !== meId) return;

    function syncProfile() {
      setStoredProfile(readStoredLynchpinProfile());
    }

    syncProfile();
    window.addEventListener("storage", syncProfile);
    window.addEventListener("focus", syncProfile);

    return () => {
      window.removeEventListener("storage", syncProfile);
      window.removeEventListener("focus", syncProfile);
    };
  }, [id]);

  return (
    <span className={`flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-full text-xs font-bold text-white ${photoUrl ? "bg-neutral-200" : person?.color ?? "bg-neutral-500"}`}>
      {photoUrl ? <img src={photoUrl} alt="" className="size-full object-cover" /> : person?.initials ?? initialsOf(id)}
    </span>
  );
}

function OutputMini({ output }: { output: Output }) {
  return (
    <div className="rounded-lg border border-neutral-200 bg-white p-3">
      <div className="flex items-center justify-between gap-3">
        <p className="truncate text-sm font-medium">{output.name}</p>
        <span className={`rounded-full border px-2 py-0.5 text-xs font-medium ${statusClass(output.status)}`}>{statusLabel(output.status)}</span>
      </div>
      <p className="mt-1 text-xs text-neutral-500">{domainLabels[output.domain]} - due {output.due}</p>
    </div>
  );
}

function StackedBar({ ok, risk, late }: { ok: number; risk: number; late: number }) {
  const total = Math.max(ok + risk + late, 1);
  return (
    <span className="mt-3 flex h-2 overflow-hidden rounded-full bg-neutral-100">
      <span className="bg-emerald-600" style={{ width: `${(ok / total) * 100}%` }} />
      <span className="bg-dd-orange" style={{ width: `${(risk / total) * 100}%` }} />
      <span className="bg-dd-red" style={{ width: `${(late / total) * 100}%` }} />
    </span>
  );
}

function DependencyCard({ id, risk, active }: { id: string; risk?: Dependency["risk"]; active?: boolean }) {
  const person = peopleSeed.find((item) => item.id === id);
  return (
    <div className={`flex h-14 w-full items-center gap-3 rounded-lg border p-2 text-left transition ${active ? "border-neutral-900 bg-neutral-900 text-white" : "border-neutral-200 bg-white hover:border-neutral-300"}`}>
      <Avatar id={id} />
      <div className="min-w-0">
        <p className="truncate text-sm font-semibold">{person?.name}</p>
        {risk ? <p className={`text-xs font-medium ${active ? "text-neutral-300" : riskText(risk)}`}>{risk} risk</p> : null}
      </div>
    </div>
  );
}
