"use client";

export type DashboardSummary = {
  year: number;
  month: number;
  outputs: number;
  outputsByDomain: Record<string, number>;
  outputsByStatus: Record<string, number>;
  averageOutputLoad: number;
  monthlyDeliverables: number;
  monthlyByStatus: Record<string, number>;
  activities: number;
  completedActivities: number;
  activeProjects: number;
  allocatedHoursPerWeek: number;
  availableHoursPerWeek: number;
  operationalRequests: number;
  openOperationalRequests: number;
};

const statusColors: Record<string, string> = {
  not_started: "bg-slate-300",
  in_progress: "bg-sky-500",
  delayed: "bg-rose-500",
  completed: "bg-emerald-500",
  cancelled: "bg-neutral-400",
};
const domainColors: Record<string, string> = { pillar: "#d71920", client: "#f28c28", internal_ops: "#0f766e" };
const labels: Record<string, string> = { not_started: "Not started", in_progress: "In progress", delayed: "Delayed", completed: "Completed", cancelled: "Cancelled", pillar: "Strategic homes", client: "Client projects", internal_ops: "Internal operations" };

function monthName(year: number, month: number) {
  return new Date(Date.UTC(year, month - 1, 1)).toLocaleDateString("en", { month: "long", year: "numeric", timeZone: "UTC" });
}

function SegmentedBar({ values, colors }: { values: Array<[string, number]>; colors: Record<string, string> }) {
  const total = values.reduce((sum, [, count]) => sum + count, 0);
  return <div className="flex h-3 overflow-hidden rounded-full bg-neutral-100" role="img" aria-label={values.map(([key, count]) => `${labels[key] ?? key}: ${count}`).join(", ")}>{values.map(([key, count]) => count ? <span key={key} className={colors[key] ?? "bg-neutral-400"} style={{ width: `${total ? count / total * 100 : 0}%` }} /> : null)}</div>;
}

function Donut({ percent }: { percent: number }) {
  const safe = Math.max(0, Math.min(percent, 100));
  const circumference = 2 * Math.PI * 43;
  return <svg viewBox="0 0 112 112" className="size-28 -rotate-90" role="img" aria-label={`${percent}% of weekly capacity allocated`}>
    <circle cx="56" cy="56" r="43" fill="none" stroke="currentColor" strokeWidth="11" className="text-neutral-100" />
    <circle cx="56" cy="56" r="43" fill="none" stroke="currentColor" strokeWidth="11" strokeLinecap="round" strokeDasharray={`${circumference * safe / 100} ${circumference}`} className={percent > 100 ? "text-rose-500" : percent > 85 ? "text-amber-500" : "text-emerald-500"} />
    <text x="56" y="58" textAnchor="middle" dominantBaseline="middle" className="rotate-90 fill-neutral-900 text-[19px] font-semibold">{percent}%</text>
  </svg>;
}

export function DisasInsights({ summary, title = "DISAS at a glance" }: { summary: DashboardSummary; title?: string }) {
  const hours = summary.availableHoursPerWeek ? Math.round(summary.allocatedHoursPerWeek / summary.availableHoursPerWeek * 100) : 0;
  const domainEntries = Object.entries(summary.outputsByDomain).sort(([a], [b]) => a.localeCompare(b));
  const statusEntries = Object.entries(summary.outputsByStatus).sort(([a], [b]) => a.localeCompare(b));
  const monthlyEntries = Object.entries(summary.monthlyByStatus).sort(([a], [b]) => a.localeCompare(b));
  return <section className="space-y-4" aria-label="DISAS data visualisations">
    <div><p className="text-xs font-semibold uppercase tracking-[0.18em] text-dd-red">Live delivery signals</p><h2 className="mt-1 text-xl font-semibold tracking-tight">{title}</h2><p className="mt-1 text-sm text-neutral-500">Aggregated from current DISAS records · {monthName(summary.year, summary.month)}</p></div>
    <div className="grid gap-4 xl:grid-cols-[1.2fr_0.8fr]">
      <article className="overflow-hidden rounded-xl border border-neutral-200 bg-gradient-to-br from-white via-white to-rose-50 p-5 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-3"><div><h3 className="font-semibold">Output portfolio</h3><p className="mt-1 text-sm text-neutral-500">{summary.outputs} tracked outputs · average workload score {summary.averageOutputLoad}</p></div><span className="rounded-full bg-neutral-900 px-3 py-1 text-xs font-medium text-white">{summary.activeProjects} client projects</span></div>
        <div className="mt-5"><SegmentedBar values={domainEntries} colors={domainColors} /><div className="mt-3 flex flex-wrap gap-x-4 gap-y-2">{domainEntries.map(([domain, count]) => <span key={domain} className="inline-flex items-center gap-2 text-xs text-neutral-600"><i className="size-2.5 rounded-full" style={{ background: domainColors[domain] ?? "#777" }} />{labels[domain] ?? domain}<b className="text-neutral-900">{count}</b></span>)}</div></div>
        <div className="mt-6 grid gap-3 sm:grid-cols-2">{statusEntries.map(([status, count]) => <div key={status} className="rounded-lg border border-white/80 bg-white/80 p-3"><div className="flex items-center justify-between gap-2"><span className="text-xs text-neutral-600">{labels[status] ?? status}</span><b className="font-mono text-sm">{count}</b></div><div className="mt-2 h-1.5 overflow-hidden rounded-full bg-neutral-100"><div className={`h-full rounded-full ${statusColors[status] ?? "bg-neutral-400"}`} style={{ width: `${summary.outputs ? count / summary.outputs * 100 : 0}%` }} /></div></div>)}</div>
      </article>
      <article className="rounded-xl border border-neutral-200 bg-white p-5 shadow-sm">
        <h3 className="font-semibold">Level of effort</h3><p className="mt-1 text-sm text-neutral-500">Allocated time against consultant capacity</p>
        <div className="mt-3 flex items-center gap-4"><Donut percent={hours} /><div><p className="text-2xl font-semibold">{summary.allocatedHoursPerWeek}<span className="ml-1 text-sm font-normal text-neutral-500">/ {summary.availableHoursPerWeek} hrs/week</span></p><p className="mt-1 text-xs text-neutral-500">Across active allocations</p></div></div>
        <div className="mt-2 grid grid-cols-2 gap-2"><div className="rounded-lg bg-neutral-50 p-3"><p className="text-xs text-neutral-500">Activities complete</p><p className="mt-1 font-mono text-lg font-semibold">{summary.completedActivities}<span className="text-sm font-normal text-neutral-500"> / {summary.activities}</span></p></div><div className="rounded-lg bg-neutral-50 p-3"><p className="text-xs text-neutral-500">Requests in review</p><p className="mt-1 font-mono text-lg font-semibold">{summary.openOperationalRequests}<span className="text-sm font-normal text-neutral-500"> / {summary.operationalRequests}</span></p></div></div>
      </article>
      <article className="rounded-xl border border-neutral-200 bg-white p-5 shadow-sm xl:col-span-2">
        <div className="flex flex-wrap items-center justify-between gap-2"><div><h3 className="font-semibold">Monthly delivery pulse</h3><p className="mt-1 text-sm text-neutral-500">Deliverables scheduled for {monthName(summary.year, summary.month)}</p></div><span className="rounded-full bg-emerald-50 px-3 py-1 text-sm font-semibold text-emerald-800">{summary.monthlyDeliverables} deliverables</span></div>
        <div className="mt-4"><SegmentedBar values={monthlyEntries} colors={statusColors} /><div className="mt-3 flex flex-wrap gap-x-5 gap-y-2">{monthlyEntries.length ? monthlyEntries.map(([status, count]) => <span key={status} className="inline-flex items-center gap-2 text-xs text-neutral-600"><i className={`size-2.5 rounded-full ${statusColors[status] ?? "bg-neutral-400"}`} />{labels[status] ?? status}<b className="text-neutral-900">{count}</b></span>) : <span className="text-xs text-neutral-500">No monthly deliverables entered yet.</span>}</div></div>
      </article>
    </div>
  </section>;
}
