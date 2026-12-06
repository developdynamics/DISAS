"use client";

import { Fragment, useCallback, useEffect, useMemo, useState, type Dispatch, type FormEvent, type ReactNode, type SetStateAction } from "react";
import Link from "next/link";
import {
  BarChart3,
  CalendarDays,
  ClipboardList,
  GitBranch,
  LayoutDashboard,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Ticket,
  UsersRound,
} from "lucide-react";
import { BrandLogo } from "@/components/brand-logo";
import { DisasInsights, type DashboardSummary } from "@/components/disas-insights";

const SIDEBAR_KEY = "disas-sidebar-collapsed";
const pages = [
  { key: "overview", label: "Overview", icon: LayoutDashboard },
  { key: "people", label: "Lynchpins", icon: UsersRound },
  { key: "workstreams", label: "Workstreams", icon: BarChart3 },
  { key: "dependencies", label: "Dependencies", icon: GitBranch },
  { key: "leave", label: "Out of Office", icon: CalendarDays },
  { key: "capacity", label: "Capacity", icon: ClipboardList },
  { key: "isr", label: "ISR tickets", icon: Ticket },
  { key: "viz", label: "Viz", icon: BarChart3 },
] as const;

type PageKey = (typeof pages)[number]["key"];
type OutputDomain = "pillar" | "client" | "internal_ops";
type OutputStatus = "not_started" | "in_progress" | "completed" | "delayed" | "cancelled";
type LeaveStatus = "pending_manager" | "pending_hr" | "approved" | "declined" | "adjustment_requested";
type TicketStatus = "open" | "in_progress" | "resolved" | "closed";

type Person = { id: string; name: string; initials: string; role: string; image?: string | null };
type Profile = {
  id: string;
  jobTitle: string;
  weeklyCapacityHours: number;
  status: string;
  user?: { name?: string | null; email?: string; image?: string | null };
};
type Output = {
  id: string;
  name: string;
  domain: OutputDomain;
  ownerConsultantId: string;
  status: OutputStatus;
  deadline: string | null;
  workloadScore: number;
  activities: Array<{ id: string; name: string; status: OutputStatus; assignedConsultantId: string | null }>;
  supportingConsultantIds: string[];
};
type Dependency = {
  id: string;
  providerConsultantId: string;
  dependentConsultantId: string;
  outputId: string | null;
  detail: string;
  risk: "low" | "medium" | "high";
};
type LeaveRequest = {
  id: string;
  leaveType: string;
  startDate: string;
  endDate: string;
  workloadSupportNote: string | null;
  status: LeaveStatus;
};
type Allocation = {
  id: string;
  outputId: string;
  allocatedHoursPerWeek: number;
  startDate: string;
  endDate: string | null;
};
type TicketRow = {
  id: string;
  requesterId: string;
  assignedToId: string | null;
  subject: string;
  description: string;
  category: string | null;
  status: TicketStatus;
  createdAt: string;
};
type DashboardData = {
  profile: Profile;
  people: Person[];
  outputs: Output[];
  dependencies: Dependency[];
  leave: LeaveRequest[];
  allocations: Allocation[];
  tickets: TicketRow[];
  summary: DashboardSummary;
};

const domains: Record<OutputDomain, string> = {
  pillar: "Strategic home",
  client: "Partner / client",
  internal_ops: "Internal operations",
};
const outputStatuses: OutputStatus[] = ["not_started", "in_progress", "delayed", "completed", "cancelled"];
const leaveTypes = ["annual", "sick", "compassionate", "study", "unpaid", "off_day", "other"];
const serviceAreas = ["Pillar I", "Pillar II", "Pillar III", "Admin", "Comms", "Finance", "Institutional Stewardship"];

function dateLabel(value?: string | null) {
  if (!value) return "No deadline";
  return new Date(value).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}
function statusLabel(status: string) {
  return status.replaceAll("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
}
function statusTone(status: OutputStatus | LeaveStatus | TicketStatus) {
  if (status === "delayed" || status === "declined") return "border-red-200 bg-red-50 text-red-800";
  if (status === "in_progress" || status === "pending_manager" || status === "pending_hr" || status === "adjustment_requested") return "border-amber-200 bg-amber-50 text-amber-900";
  if (status === "completed" || status === "approved" || status === "resolved" || status === "closed") return "border-emerald-200 bg-emerald-50 text-emerald-800";
  return "border-neutral-200 bg-neutral-100 text-neutral-700";
}

export default function GeneralDashboardClient() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [page, setPage] = useState<PageKey>("overview");
  const [collapsed, setCollapsed] = useState(false);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [leaveOpen, setLeaveOpen] = useState(false);
  const [ticketOpen, setTicketOpen] = useState(false);
  const [formError, setFormError] = useState("");
  const [leaveForm, setLeaveForm] = useState({ type: "annual", startDate: "", endDate: "", note: "" });
  const [ticketForm, setTicketForm] = useState({ assigneeId: "", category: "Admin", subject: "", description: "" });

  const refresh = useCallback(async (quiet = false) => {
    if (!quiet) setLoading(true);
    setError("");
    try {
      const paths = ["/api/consultants/me", "/api/consultants/directory", "/api/workstreams", "/api/dependencies", "/api/leave", "/api/capacity/allocations", "/api/isr", "/api/dashboard/summary"];
      const responses = await Promise.all(paths.map((path) => fetch(path, { cache: "no-store" })));
      const badIndex = responses.findIndex((response) => !response.ok);
      if (badIndex >= 0) throw new Error(`Could not load ${paths[badIndex].replace("/api/", "")} data (${responses[badIndex].status}).`);
      const [profile, directory, outputs, dependencies, leave, allocations, tickets, summary] = await Promise.all(responses.map((response) => response.json()));
      const self: Profile = profile;
      const people: Person[] = directory.map((person: any) => ({
        id: person.id,
        name: person.name,
        initials: person.initials,
        role: person.role,
        image: person.image ?? (person.id === self.id ? profile.user?.image ?? null : null),
      }));
      setData({ profile: self, people, outputs, dependencies, leave, allocations, tickets, summary });
      setTicketForm((current) => ({ ...current, assigneeId: current.assigneeId || people[0]?.id || "" }));
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Dashboard data could not be loaded.");
    } finally {
      if (!quiet) setLoading(false);
    }
  }, []);

  useEffect(() => {
    try { setCollapsed(window.localStorage.getItem(SIDEBAR_KEY) === "true"); } catch {}
    void refresh();
  }, [refresh]);

  const profileName = data?.profile.user?.name?.trim() || data?.profile.user?.email?.split("@")[0] || "Consultant";
  const personById = useMemo(() => new Map(data?.people.map((person) => [person.id, person]) ?? []), [data?.people]);
  const outputById = useMemo(() => new Map(data?.outputs.map((output) => [output.id, output]) ?? []), [data?.outputs]);
  const ownedOutputs = data?.outputs.filter((output) => output.ownerConsultantId === data.profile.id) ?? [];
  const delayedOutputs = ownedOutputs.filter((output) => output.status === "delayed");
  const openTickets = data?.tickets.filter((ticket) => ticket.status === "open" || ticket.status === "in_progress") ?? [];
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const activeAllocations = data?.allocations.filter((row) => {
    const starts = new Date(row.startDate);
    const ends = row.endDate ? new Date(row.endDate) : null;
    return starts <= today && (!ends || ends >= today);
  }) ?? [];
  const allocatedHours = activeAllocations.reduce((total, row) => total + row.allocatedHoursPerWeek, 0);
  const capacity = data?.profile.weeklyCapacityHours ?? 0;
  const utilization = capacity ? Math.round((allocatedHours / capacity) * 100) : 0;
  const relatedDependencies = data?.dependencies.filter((item) => item.providerConsultantId === data.profile.id || item.dependentConsultantId === data.profile.id) ?? [];
  const upcomingLeave = data?.leave.filter((item) => item.status === "approved" && new Date(item.endDate) >= today) ?? [];

  function toggleSidebar() {
    setCollapsed((current) => {
      const next = !current;
      try { window.localStorage.setItem(SIDEBAR_KEY, String(next)); } catch {}
      return next;
    });
  }

  async function send(path: string, method: string, body: unknown) {
    setSaving(true);
    setFormError("");
    try {
      const response = await fetch(path, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error ?? "Could not save changes.");
      await refresh(true);
      return true;
    } catch (saveError) {
      setFormError(saveError instanceof Error ? saveError.message : "Could not save changes.");
      return false;
    } finally {
      setSaving(false);
    }
  }

  async function changeOutputStatus(output: Output, status: OutputStatus) {
    if (output.ownerConsultantId !== data?.profile.id) return;
    await send(`/api/workstreams/${output.id}`, "PATCH", { status });
  }

  async function submitLeave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const ok = await send("/api/leave", "POST", {
      leaveType: leaveForm.type,
      startDate: leaveForm.startDate,
      endDate: leaveForm.endDate,
      workloadSupportNote: leaveForm.note || undefined,
    });
    if (ok) {
      setLeaveForm({ type: "annual", startDate: "", endDate: "", note: "" });
      setLeaveOpen(false);
    }
  }

  async function submitTicket(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const ok = await send("/api/isr", "POST", {
      subject: ticketForm.subject,
      description: ticketForm.description,
      category: ticketForm.category,
      assignedToId: ticketForm.assigneeId || null,
    });
    if (ok) {
      setTicketForm((current) => ({ ...current, subject: "", description: "" }));
      setTicketOpen(false);
    }
  }

  const visiblePeople = (data?.people ?? []).filter((person) => `${person.name} ${person.role}`.toLowerCase().includes(search.toLowerCase()));

  if (loading) return <main className="grid min-h-screen place-items-center bg-[var(--bg)] p-6 text-sm text-[var(--ink-soft)]">Loading your live DISAS data…</main>;
  if (!data) return <main className="grid min-h-screen place-items-center bg-[var(--bg)] p-6"><div className="max-w-md rounded-xl border border-red-200 bg-white p-5 text-sm text-red-800"><p>{error || "Dashboard data could not be loaded."}</p><button type="button" onClick={() => void refresh()} className="mt-3 rounded-md bg-neutral-900 px-3 py-2 font-medium text-white">Try again</button></div></main>;

  return (
    <main className="min-h-screen bg-[var(--bg)] text-[var(--ink)]">
      <aside className={`fixed inset-y-0 left-0 z-20 hidden flex-col border-r transition-all duration-200 lg:flex ${collapsed ? "w-12 border-neutral-900 bg-neutral-950 px-2 py-3 text-white" : "w-64 border-[var(--rule)] bg-[var(--panel)] px-4 py-5"}`}>
        <div className={`flex items-center ${collapsed ? "justify-center" : "justify-between gap-3"}`}>
          {collapsed ? null : <Link href="/gendashboard" className="flex min-w-0 items-center gap-3"><BrandLogo /><span><span className="block text-sm font-semibold">DISAS</span><span className="block text-xs text-[var(--ink-faint)]">General dashboard</span></span></Link>}
          <button type="button" onClick={toggleSidebar} aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"} className="flex size-8 items-center justify-center rounded border border-[var(--rule)]">{collapsed ? <PanelLeftOpen className="size-4" /> : <PanelLeftClose className="size-4" />}</button>
        </div>
        <nav className="mt-8 space-y-1">{pages.map((item) => { const Icon = item.icon; return <button key={item.key} type="button" onClick={() => setPage(item.key)} title={collapsed ? item.label : undefined} className={`flex w-full items-center rounded text-sm font-medium ${collapsed ? "size-8 justify-center" : "gap-3 px-3 py-2"} ${page === item.key ? "bg-[var(--panel-2)] text-[var(--ink)]" : "text-[var(--ink-soft)] hover:bg-[var(--panel-2)]"}`}><Icon className="size-4 shrink-0" />{collapsed ? <span className="sr-only">{item.label}</span> : item.label}</button>; })}</nav>
        <div className="flex-1" />
        <Link href="/consultants?view=profile" title={collapsed ? "My profile" : undefined} className={`flex items-center rounded-lg border border-[var(--rule)] ${collapsed ? "justify-center p-1" : "gap-3 p-3"}`}>
          <Avatar person={personById.get(data.profile.id)} name={profileName} />
          {collapsed ? null : <span className="min-w-0"><span className="block truncate text-sm font-semibold">{profileName}</span><span className="block text-xs text-[var(--ink-faint)]">My profile</span></span>}
        </Link>
      </aside>

      <div className={`min-h-screen transition-all duration-200 ${collapsed ? "lg:pl-12" : "lg:pl-64"}`}>
        <header className="sticky top-0 z-10 border-b border-[var(--rule)] bg-[var(--panel)] px-4 py-3 backdrop-blur lg:px-8">
          <div className="flex flex-wrap items-center justify-between gap-4"><div><p className="text-xs font-semibold uppercase tracking-wider text-dd-red">General dashboard</p><h1 className="mt-1 text-2xl font-semibold">{pages.find((item) => item.key === page)?.label}</h1><p className="mt-1 text-sm text-[var(--ink-soft)]">Live from your DISAS records</p></div><button type="button" onClick={() => void refresh(true)} className="rounded-md border border-[var(--rule)] px-3 py-2 text-sm font-medium hover:bg-[var(--panel-2)]">Refresh</button></div>
          <nav className="mt-3 flex gap-1 overflow-x-auto lg:hidden">{pages.map((item) => { const Icon = item.icon; return <button key={item.key} type="button" onClick={() => setPage(item.key)} title={item.label} className={`flex size-10 shrink-0 items-center justify-center rounded border ${page === item.key ? "border-neutral-900 bg-neutral-900 text-white" : "border-[var(--rule)]"}`}><Icon className="size-4" /><span className="sr-only">{item.label}</span></button>; })}</nav>
        </header>

        <div className="min-h-[calc(100vh-92px)] p-4 lg:p-8">
          {error ? <p role="alert" className="mb-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">{error}</p> : null}
          {page === "overview" ? <OverviewPage profileName={profileName} outputs={ownedOutputs} allocations={activeAllocations} capacity={capacity} utilization={utilization} delayed={delayedOutputs.length} tickets={openTickets.length} leave={upcomingLeave} dependencies={relatedDependencies} people={personById} onNavigate={setPage} /> : null}
          {page === "viz" ? <DisasInsights summary={data.summary} title="DISAS delivery overview" /> : null}
          {page === "people" ? <PeoplePage people={visiblePeople} ownId={data.profile.id} search={search} setSearch={setSearch} /> : null}
          {page === "workstreams" ? <WorkstreamsPage outputs={data.outputs} ownId={data.profile.id} people={personById} onStatusChange={changeOutputStatus} saving={saving} /> : null}
          {page === "dependencies" ? <DependenciesPage dependencies={relatedDependencies} people={personById} outputs={outputById} ownId={data.profile.id} /> : null}
          {page === "leave" ? <LeavePage requests={data.leave} form={leaveForm} setForm={setLeaveForm} open={leaveOpen} setOpen={setLeaveOpen} onSubmit={submitLeave} saving={saving} error={formError} /> : null}
          {page === "capacity" ? <CapacityPage allocations={activeAllocations} outputs={outputById} capacity={capacity} allocated={allocatedHours} /> : null}
          {page === "isr" ? <ISRPage tickets={data.tickets} people={personById} form={ticketForm} setForm={setTicketForm} open={ticketOpen} setOpen={setTicketOpen} onSubmit={submitTicket} saving={saving} error={formError} ownId={data.profile.id} onUpdated={() => refresh(true)} /> : null}
        </div>
      </div>
    </main>
  );
}

function Card({ title, children, action }: { title: string; children: ReactNode; action?: ReactNode }) {
  return <section className="rounded-xl border border-[var(--rule)] bg-[var(--panel)] p-4 shadow-sm"><div className="mb-3 flex items-center justify-between gap-3"><h2 className="text-sm font-semibold uppercase tracking-wider text-[var(--ink-soft)]">{title}</h2>{action}</div>{children}</section>;
}
function Stat({ label, value, hint }: { label: string; value: string; hint: string }) {
  return <article className="rounded-xl border border-[var(--rule)] bg-[var(--panel)] p-4"><p className="text-xs font-semibold uppercase tracking-wider text-[var(--ink-faint)]">{label}</p><p className="mt-2 text-3xl font-semibold">{value}</p><p className="mt-1 text-sm text-[var(--ink-soft)]">{hint}</p></article>;
}
function Empty({ children }: { children: ReactNode }) {
  return <p className="rounded-lg border border-dashed border-[var(--rule)] p-5 text-center text-sm text-[var(--ink-soft)]">{children}</p>;
}
function Avatar({ person, name }: { person?: Person; name?: string }) {
  const initials = person?.initials || (name ?? "?").split(/\s+/).map((part) => part[0]).slice(0, 2).join("").toUpperCase();
  return <span className="flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-dd-red text-xs font-bold text-white">{person?.image ? <img src={person.image} alt="" className="size-full object-cover" /> : initials}</span>;
}
function Badge({ status }: { status: OutputStatus | LeaveStatus | TicketStatus }) {
  return <span className={`inline-flex rounded-full border px-2.5 py-1 text-xs font-medium ${statusTone(status)}`}>{statusLabel(status)}</span>;
}

function OverviewPage({ profileName, outputs, allocations, capacity, utilization, delayed, tickets, leave, dependencies, people, onNavigate }: {
  profileName: string; outputs: Output[]; allocations: Allocation[]; capacity: number; utilization: number; delayed: number; tickets: number;
  leave: LeaveRequest[]; dependencies: Dependency[]; people: Map<string, Person>; onNavigate: (page: PageKey) => void;
}) {
  const overdue = outputs.filter((output) => output.deadline && new Date(output.deadline) < new Date() && output.status !== "completed" && output.status !== "cancelled");
  return <div className="space-y-5"><section><p className="text-sm text-[var(--ink-soft)]">Welcome back, {profileName}.</p><h2 className="mt-1 text-2xl font-semibold">Your current work</h2></section>
    <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4"><Stat label="Open outputs" value={String(outputs.filter((item) => item.status !== "completed" && item.status !== "cancelled").length)} hint="Owned by you" /><Stat label="Delayed" value={String(delayed)} hint="Your outputs" /><Stat label="Capacity used" value={`${utilization}%`} hint={`${allocatedHoursLabel(allocations)} of ${capacity}h allocated`} /><Stat label="Open ISR tickets" value={String(tickets)} hint="Assigned to you or raised by you" /></section>
    <section className="grid gap-4 xl:grid-cols-2"><Card title="Work needing attention" action={<button onClick={() => onNavigate("workstreams")} className="text-sm font-medium text-dd-red">All outputs</button>}>{overdue.length ? <div className="space-y-2">{overdue.slice(0, 5).map((output) => <div key={output.id} className="flex items-center justify-between gap-3 rounded-lg bg-[var(--panel-2)] p-3"><span className="text-sm font-medium">{output.name}</span><Badge status={output.status} /></div>)}</div> : <Empty>No overdue outputs.</Empty>}</Card><Card title="Your allocations">{allocations.length ? <div className="space-y-2">{allocations.slice(0, 5).map((row) => <p key={row.id} className="flex justify-between rounded-lg bg-[var(--panel-2)] p-3 text-sm"><span>{row.outputId}</span><span>{row.allocatedHoursPerWeek}h/wk</span></p>)}</div> : <Empty>No active capacity allocations.</Empty>}</Card></section>
    <section className="grid gap-4 xl:grid-cols-2"><Card title="Dependencies" action={<button onClick={() => onNavigate("dependencies")} className="text-sm font-medium text-dd-red">View all</button>}>{dependencies.length ? <div className="space-y-2">{dependencies.slice(0, 4).map((dep) => { const provider = people.get(dep.providerConsultantId); const dependent = people.get(dep.dependentConsultantId); return <div key={dep.id} className="rounded-lg bg-[var(--panel-2)] p-3"><p className="text-sm font-medium">{provider?.name ?? "Consultant"} → {dependent?.name ?? "Consultant"}</p><p className="mt-1 text-xs text-[var(--ink-soft)]">{dep.detail} · {dep.risk} risk</p></div>; })}</div> : <Empty>No dependency records involve you.</Empty>}</Card><Card title="Upcoming Out of Office" action={<button onClick={() => onNavigate("leave")} className="text-sm font-medium text-dd-red">View requests</button>}>{leave.length ? <div className="space-y-2">{leave.slice(0, 4).map((item) => <p key={item.id} className="flex flex-wrap justify-between gap-2 rounded-lg bg-[var(--panel-2)] p-3 text-sm"><span>{statusLabel(item.leaveType as any)} · {dateLabel(item.startDate)} – {dateLabel(item.endDate)}</span><Badge status={item.status} /></p>)}</div> : <Empty>No approved leave on record.</Empty>}</Card></section>
  </div>;
}
function allocatedHoursLabel(rows: Allocation[]) { return rows.reduce((sum, row) => sum + row.allocatedHoursPerWeek, 0); }

function PeoplePage({ people, ownId, search, setSearch }: { people: Person[]; ownId: string; search: string; setSearch: (value: string) => void }) {
  return <div className="space-y-4"><div className="relative max-w-md"><Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-neutral-400" /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search people" className="w-full rounded-lg border border-[var(--rule)] bg-[var(--panel)] py-2 pl-9 pr-3 text-sm" /></div><section className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">{people.map((person) => <article key={person.id} className="flex items-center gap-3 rounded-xl border border-[var(--rule)] bg-[var(--panel)] p-4"><Avatar person={person} /><div className="min-w-0"><p className="truncate text-sm font-semibold">{person.name}{person.id === ownId ? " (you)" : ""}</p><p className="truncate text-xs text-[var(--ink-soft)]">{person.role}</p></div></article>)}</section>{!people.length ? <Empty>No consultants match that search.</Empty> : null}</div>;
}

function WorkstreamsPage({ outputs, ownId, people, onStatusChange, saving }: { outputs: Output[]; ownId: string; people: Map<string, Person>; onStatusChange: (output: Output, status: OutputStatus) => void; saving: boolean }) {
  return <Card title="Workstreams and work items">{outputs.length ? <div className="overflow-x-auto"><table className="w-full min-w-[760px] text-left text-sm"><thead className="bg-[var(--panel-2)] text-xs uppercase tracking-wider text-[var(--ink-soft)]"><tr><th className="px-3 py-3">Output</th><th>Domain</th><th>Owner</th><th>Status</th><th>Deadline</th><th>Load</th></tr></thead><tbody className="divide-y divide-[var(--rule)]">{outputs.map((output) => <tr key={output.id}><td className="px-3 py-3 font-medium">{output.name}</td><td>{domains[output.domain]}</td><td>{people.get(output.ownerConsultantId)?.name ?? "Consultant"}</td><td>{output.ownerConsultantId === ownId ? <select disabled={saving} value={output.status} onChange={(event) => onStatusChange(output, event.target.value as OutputStatus)} className="rounded-md border border-[var(--rule)] bg-[var(--panel)] px-2 py-1 text-xs">{outputStatuses.map((status) => <option key={status} value={status}>{statusLabel(status)}</option>)}</select> : <Badge status={output.status} />}</td><td>{dateLabel(output.deadline)}</td><td>{output.workloadScore}</td></tr>)}</tbody></table></div> : <Empty>No workstreams are assigned to you yet.</Empty>}</Card>;
}

function DependenciesPage({ dependencies, people, outputs, ownId }: { dependencies: Dependency[]; people: Map<string, Person>; outputs: Map<string, Output>; ownId: string }) {
  return <Card title="Dependencies connected to your work">{dependencies.length ? <div className="space-y-3">{dependencies.map((item) => { const provider = people.get(item.providerConsultantId); const dependent = people.get(item.dependentConsultantId); const output = item.outputId ? outputs.get(item.outputId) : null; return <article key={item.id} className="rounded-lg border border-[var(--rule)] bg-[var(--panel-2)] p-4"><div className="flex flex-wrap items-center justify-between gap-2"><p className="font-medium">{provider?.name ?? "Consultant"} → {dependent?.name ?? "Consultant"}{item.providerConsultantId === ownId || item.dependentConsultantId === ownId ? " · your work" : ""}</p><span className={`text-xs font-semibold ${item.risk === "high" ? "text-red-700" : item.risk === "medium" ? "text-amber-700" : "text-emerald-700"}`}>{item.risk} risk</span></div><p className="mt-2 text-sm text-[var(--ink-soft)]">{item.detail}{output ? ` · ${output.name}` : ""}</p></article>; })}</div> : <Empty>No dependency records involve your consultant profile.</Empty>}</Card>;
}

function LeavePage({ requests, form, setForm, open, setOpen, onSubmit, saving, error }: { requests: LeaveRequest[]; form: { type: string; startDate: string; endDate: string; note: string }; setForm: Dispatch<SetStateAction<{ type: string; startDate: string; endDate: string; note: string }>>; open: boolean; setOpen: (open: boolean) => void; onSubmit: (event: FormEvent<HTMLFormElement>) => void; saving: boolean; error: string }) {
  return <Card title="Out of Office requests" action={<button type="button" onClick={() => setOpen(!open)} className="rounded-md bg-neutral-900 px-3 py-2 text-sm font-medium text-white">{open ? "Cancel" : "Request time off"}</button>}>{open ? <form onSubmit={onSubmit} className="mb-4 grid gap-3 rounded-lg bg-[var(--panel-2)] p-4 md:grid-cols-2"><label className="text-xs font-medium">Type<select value={form.type} onChange={(event) => setForm({ ...form, type: event.target.value })} className="mt-1 w-full rounded border border-[var(--rule)] bg-[var(--panel)] p-2 text-sm">{leaveTypes.map((type) => <option key={type} value={type}>{statusLabel(type as any)}</option>)}</select></label><label className="text-xs font-medium">Start date<input required type="date" value={form.startDate} onChange={(event) => setForm({ ...form, startDate: event.target.value })} className="mt-1 w-full rounded border border-[var(--rule)] bg-[var(--panel)] p-2 text-sm" /></label><label className="text-xs font-medium">End date<input required type="date" min={form.startDate} value={form.endDate} onChange={(event) => setForm({ ...form, endDate: event.target.value })} className="mt-1 w-full rounded border border-[var(--rule)] bg-[var(--panel)] p-2 text-sm" /></label><label className="text-xs font-medium md:col-span-2">Workload cover note<textarea value={form.note} onChange={(event) => setForm({ ...form, note: event.target.value })} maxLength={2000} rows={3} className="mt-1 w-full rounded border border-[var(--rule)] bg-[var(--panel)] p-2 text-sm" /></label>{error ? <p role="alert" className="text-sm text-red-700 md:col-span-2">{error}</p> : null}<button disabled={saving} className="w-fit rounded bg-dd-red px-3 py-2 text-sm font-semibold text-white disabled:opacity-50">{saving ? "Submitting…" : "Submit request"}</button></form> : null}{requests.length ? <div className="overflow-x-auto"><table className="w-full min-w-[620px] text-left text-sm"><thead className="bg-[var(--panel-2)] text-xs uppercase"><tr><th className="px-3 py-3">Type</th><th>Dates</th><th>Status</th><th>Cover note</th></tr></thead><tbody className="divide-y divide-[var(--rule)]">{requests.map((item) => <tr key={item.id}><td className="px-3 py-3">{statusLabel(item.leaveType)}</td><td>{dateLabel(item.startDate)} – {dateLabel(item.endDate)}</td><td><Badge status={item.status} /></td><td className="max-w-sm truncate">{item.workloadSupportNote || "—"}</td></tr>)}</tbody></table></div> : <Empty>No Out of Office requests found.</Empty>}</Card>;
}

function CapacityPage({ allocations, outputs, capacity, allocated }: { allocations: Allocation[]; outputs: Map<string, Output>; capacity: number; allocated: number }) {
  const percent = capacity ? Math.round(allocated / capacity * 100) : 0;
  return <div className="space-y-4"><Card title="Your weekly capacity"><p className="text-2xl font-semibold">{allocated}h / {capacity}h <span className="text-base font-normal text-[var(--ink-soft)]">({percent}%)</span></p><div className="mt-3 h-2 rounded bg-[var(--panel-2)]"><span className={`block h-2 rounded ${percent > 100 ? "bg-red-600" : percent > 85 ? "bg-amber-500" : "bg-emerald-600"}`} style={{ width: `${Math.min(percent, 100)}%` }} /></div></Card><Card title="Active allocations">{allocations.length ? <div className="space-y-2">{allocations.map((row) => <p key={row.id} className="flex flex-wrap justify-between gap-2 rounded-lg bg-[var(--panel-2)] p-3 text-sm"><span>{outputs.get(row.outputId)?.name ?? "Workstream"}</span><span>{row.allocatedHoursPerWeek}h/week · since {dateLabel(row.startDate)}</span></p>)}</div> : <Empty>No active allocations are recorded.</Empty>}</Card></div>;
}

function ISRPage({ tickets, people, form, setForm, open, setOpen, onSubmit, saving, error, ownId, onUpdated }: { tickets: TicketRow[]; people: Map<string, Person>; form: { assigneeId: string; category: string; subject: string; description: string }; setForm: Dispatch<SetStateAction<{ assigneeId: string; category: string; subject: string; description: string }>>; open: boolean; setOpen: (open: boolean) => void; onSubmit: (event: FormEvent<HTMLFormElement>) => void; saving: boolean; error: string; ownId: string; onUpdated: () => Promise<void> }) {
  const received = tickets.filter((ticket) => ticket.assignedToId === ownId);
  const sent = tickets.filter((ticket) => ticket.requesterId === ownId);
  return <Card title="Internal service requests" action={<button type="button" onClick={() => setOpen(!open)} className="rounded-md bg-neutral-900 px-3 py-2 text-sm font-medium text-white">{open ? "Cancel" : "New ticket"}</button>}>{open ? <form onSubmit={onSubmit} className="mb-4 grid gap-3 rounded-lg bg-[var(--panel-2)] p-4 md:grid-cols-2"><label className="text-xs font-medium">Service area<select value={form.category} onChange={(event) => setForm({ ...form, category: event.target.value })} className="mt-1 w-full rounded border border-[var(--rule)] bg-[var(--panel)] p-2 text-sm">{serviceAreas.map((area) => <option key={area}>{area}</option>)}</select></label><label className="text-xs font-medium">Assign to<select value={form.assigneeId} onChange={(event) => setForm({ ...form, assigneeId: event.target.value })} className="mt-1 w-full rounded border border-[var(--rule)] bg-[var(--panel)] p-2 text-sm">{Array.from(people.values()).map((person) => <option key={person.id} value={person.id}>{person.name}</option>)}</select></label><label className="text-xs font-medium md:col-span-2">Subject<input required minLength={3} maxLength={300} value={form.subject} onChange={(event) => setForm({ ...form, subject: event.target.value })} className="mt-1 w-full rounded border border-[var(--rule)] bg-[var(--panel)] p-2 text-sm" /></label><label className="text-xs font-medium md:col-span-2">Details<textarea required minLength={3} maxLength={5000} rows={3} value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} className="mt-1 w-full rounded border border-[var(--rule)] bg-[var(--panel)] p-2 text-sm" /></label>{error ? <p role="alert" className="text-sm text-red-700 md:col-span-2">{error}</p> : null}<button disabled={saving} className="w-fit rounded bg-dd-red px-3 py-2 text-sm font-semibold text-white disabled:opacity-50">{saving ? "Submitting…" : "Submit ticket"}</button></form> : null}<div className="space-y-5"><TicketTable title="Assigned to me" rows={received} people={people} ownId={ownId} onUpdated={onUpdated} /><TicketTable title="Raised by me" rows={sent} people={people} ownId={ownId} onUpdated={onUpdated} /></div></Card>;
}

type TicketMessage = { id: string; authorConsultantId: string; authorName: string | null; body: string; createdAt: string };
function TicketTable({ title, rows, people, ownId, onUpdated }: { title: string; rows: TicketRow[]; people: Map<string, Person>; ownId: string; onUpdated: () => Promise<void> }) {
  const [expanded, setExpanded] = useState("");
  const [messages, setMessages] = useState<TicketMessage[]>([]);
  const [reply, setReply] = useState("");
  const [busy, setBusy] = useState(false);
  const [threadError, setThreadError] = useState("");

  async function loadThread(ticketId: string) {
    const response = await fetch(`/api/isr/${ticketId}`, { cache: "no-store" });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(result.error ?? "This ticket could not be opened.");
    setMessages(result.messages ?? []);
  }

  async function toggle(ticketId: string) {
    setThreadError("");
    if (expanded === ticketId) { setExpanded(""); return; }
    setExpanded(ticketId);
    setMessages([]);
    try { await loadThread(ticketId); }
    catch (reason) { setThreadError(reason instanceof Error ? reason.message : "This ticket could not be opened."); }
  }

  async function sendReply(event: FormEvent<HTMLFormElement>, ticketId: string) {
    event.preventDefault();
    setBusy(true);
    setThreadError("");
    try {
      const response = await fetch(`/api/isr/${ticketId}/messages`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ body: reply }) });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error ?? "Message could not be sent.");
      setReply("");
      await loadThread(ticketId);
    } catch (reason) {
      setThreadError(reason instanceof Error ? reason.message : "Message could not be sent.");
    } finally { setBusy(false); }
  }

  async function markDone(ticketId: string) {
    setBusy(true);
    setThreadError("");
    const response = await fetch(`/api/isr/${ticketId}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status: "resolved" }) });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) setThreadError(result.error ?? "Ticket could not be updated.");
    else await onUpdated();
    setBusy(false);
  }

  return <section><h3 className="mb-2 font-semibold">{title}</h3>{rows.length ? <div className="overflow-x-auto"><table className="w-full min-w-[600px] text-left text-sm"><thead className="bg-[var(--panel-2)] text-xs uppercase"><tr><th className="px-3 py-3">Subject</th><th>Other person</th><th>Area</th><th>Status</th><th>Opened</th></tr></thead><tbody className="divide-y divide-[var(--rule)]">{rows.map((ticket) => { const otherPersonId = ticket.requesterId === ownId ? ticket.assignedToId : ticket.requesterId; const isOpen = expanded === ticket.id; return <Fragment key={ticket.id}><tr><td className="px-3 py-3 font-medium"><button type="button" onClick={() => void toggle(ticket.id)} className="text-left hover:text-dd-red hover:underline">{ticket.subject}</button><p className="mt-1 text-xs font-normal text-[var(--ink-soft)]">{ticket.description}</p></td><td>{otherPersonId ? people.get(otherPersonId)?.name ?? "—" : "—"}</td><td>{ticket.category ?? "—"}</td><td><Badge status={ticket.status} /></td><td>{dateLabel(ticket.createdAt)}</td></tr>{isOpen ? <tr><td colSpan={5} className="bg-[var(--panel-2)] p-4"><div className="space-y-3">{messages.map((message) => <article key={message.id} className="rounded-lg border border-[var(--rule)] bg-[var(--panel)] p-3"><p className="text-xs font-semibold">{message.authorName ?? people.get(message.authorConsultantId)?.name ?? "User"}</p><p className="mt-1 whitespace-pre-wrap text-sm">{message.body}</p></article>)}{!messages.length ? <p className="text-sm text-[var(--ink-soft)]">No messages yet.</p> : null}{threadError ? <p role="alert" className="text-sm text-red-700">{threadError}</p> : null}<form onSubmit={(event) => void sendReply(event, ticket.id)} className="flex flex-col gap-2 sm:flex-row"><input aria-label="Reply to ticket" value={reply} onChange={(event) => setReply(event.target.value)} maxLength={4000} required placeholder="Write a message to the other person" className="min-w-0 flex-1 rounded-md border border-[var(--rule)] bg-[var(--panel)] px-3 py-2 text-sm" /><button disabled={busy} className="rounded-md bg-neutral-900 px-3 py-2 text-sm font-semibold text-white disabled:opacity-50">Send message</button>{ticket.assignedToId === ownId && ticket.status !== "resolved" && ticket.status !== "closed" ? <button type="button" disabled={busy} onClick={() => void markDone(ticket.id)} className="rounded-md border border-emerald-300 px-3 py-2 text-sm font-semibold text-emerald-800 disabled:opacity-50">Mark done</button> : null}</form></div></td></tr> : null}</Fragment>; })}</tbody></table></div> : <Empty>No tickets in this list.</Empty>}</section>;
}
