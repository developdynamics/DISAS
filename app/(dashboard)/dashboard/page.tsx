import Link from "next/link";
import Image from "next/image";
import { AlertTriangle, ArrowRight, CheckCircle2, GitBranch, Gauge, UsersRound } from "lucide-react";
import { getCapacityFlags } from "@/lib/capacity-planning";
import { getDashboardData } from "@/lib/dashboard-data";

const statusStyles = {
  low_load: "bg-sky-100 text-sky-800",
  balanced: "bg-emerald-100 text-emerald-800",
  high_load: "bg-amber-100 text-amber-900",
  overwhelmed: "bg-red-100 text-red-800",
};

export default async function DashboardPage() {
  const dashboard = await getDashboardData();
  const flags = getCapacityFlags(dashboard);

  return (
    <main className="space-y-5 px-4 py-6 lg:px-8">
      <section className="grid gap-4 xl:grid-cols-[1.4fr_0.8fr]">
        <div className="overflow-hidden rounded-xl border border-neutral-200 bg-white">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-neutral-200 px-5 py-4">
            <div>
              <p className="text-sm font-medium text-neutral-500">Leadership view</p>
              <h2 className="mt-1 text-2xl font-semibold tracking-tight">Workload, ownership and risk</h2>
            </div>
            <Link
              href="/dashboard/dependencies"
              className="inline-flex items-center gap-2 rounded-md bg-neutral-900 px-3 py-2 text-sm font-medium text-white transition hover:bg-dd-red focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-dd-red"
            >
              Dependency map
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          </div>

          <div className="grid gap-3 bg-[radial-gradient(circle,#e5e5e5_1px,transparent_1px)] p-5 [background-size:20px_20px] dark:bg-none sm:grid-cols-2 xl:grid-cols-4">
            <MetricCard icon={UsersRound} label="Lynchpins" value={dashboard.consultants.length.toString()} />
            <MetricCard icon={Gauge} label="Average utilisation" value={`${dashboard.averageUtilisation}%`} />
            <MetricCard icon={CheckCircle2} label="Activities closed" value={`${dashboard.completedActivities}/${dashboard.totalActivities}`} />
            <MetricCard icon={GitBranch} label="High-risk dependencies" value={dashboard.highRiskDependencies.toString()} />
          </div>
        </div>

        <div className="rounded-xl border border-neutral-200 bg-white p-5">
          <div className="flex items-center justify-between gap-3 border-b border-neutral-200 pb-3">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-neutral-600">Capacity flags</h2>
            <AlertTriangle className="size-5 text-dd-orange" aria-hidden="true" />
          </div>
          <div className="mt-4 space-y-3">
            {flags.slice(0, 4).map((flag) => (
              <div key={`${flag.type}-${flag.title}`} className="rounded-lg border border-neutral-200 bg-white p-3 transition hover:border-neutral-300 hover:shadow-sm">
                <div className="flex items-center justify-between gap-3">
                  <p className="text-sm font-semibold">{flag.title}</p>
                  <span className={flag.severity === "high" ? "text-xs font-bold text-dd-red" : "text-xs font-bold text-amber-700"}>
                    {flag.severity}
                  </span>
                </div>
                <p className="mt-1 text-xs leading-5 text-neutral-600">{flag.detail}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="grid gap-4 xl:grid-cols-[0.95fr_1.05fr]">
        <div className="rounded-xl border border-neutral-200 bg-white p-5">
          <div className="flex items-center justify-between border-b border-neutral-200 pb-3">
            <h2 className="text-lg font-semibold">Lynchpin load</h2>
            <Link
              href="/dashboard/consultants"
              className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-sm font-medium text-dd-red transition hover:bg-neutral-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-dd-red"
            >
              View profiles
            </Link>
          </div>
          <div className="mt-4 space-y-3">
            {dashboard.consultants.map((consultant) => (
              <div key={consultant.id} className="rounded-lg border border-neutral-200 bg-white p-3 transition hover:border-neutral-300 hover:shadow-sm">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-full bg-neutral-100 text-xs font-bold text-neutral-800">
                      {consultant.image ? <Image src={consultant.image} alt="" width={40} height={40} unoptimized className="size-full object-cover" /> : consultant.initials}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold">{consultant.name}</p>
                      <p className="text-xs text-neutral-500">{consultant.role}</p>
                    </div>
                  </div>
                  <span className={`rounded-full px-2 py-1 text-xs font-medium ${statusStyles[consultant.load.workloadStatus]}`}>
                    {consultant.load.workloadStatus.replace("_", " ")}
                  </span>
                </div>
                <div className="mt-2 h-2 rounded bg-neutral-100">
                  <div className="h-2 rounded bg-dd-red" style={{ width: `${Math.min(consultant.load.utilisation, 100)}%` }} />
                </div>
                <p className="mt-1 text-xs text-neutral-500">
                  {consultant.load.allocatedHours}/{consultant.load.weeklyCapacityHours} hrs | score {consultant.load.workloadScore}
                </p>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-xl border border-neutral-200 bg-white p-5">
          <div className="flex items-center justify-between border-b border-neutral-200 pb-3">
            <h2 className="text-lg font-semibold">Active workstreams</h2>
            <Link
              href="/dashboard/workstreams"
              className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-sm font-medium text-dd-red transition hover:bg-neutral-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-dd-red"
            >
              View workstreams
            </Link>
          </div>
          <div className="mt-4 grid gap-3">
            {dashboard.workstreams.map((workstream) => (
              <article key={workstream.id} className="rounded-lg border border-neutral-200 bg-white p-4 transition hover:border-neutral-300 hover:shadow-sm">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-medium uppercase tracking-wider text-neutral-500">{workstream.alignment}</p>
                    <h3 className="mt-1 font-semibold">{workstream.name}</h3>
                  </div>
                  <span className="rounded-full bg-neutral-100 px-2 py-1 text-xs font-medium">{workstream.status.replace("_", " ")}</span>
                </div>
                <div className="mt-4 grid gap-3 text-sm sm:grid-cols-3">
                  <div>
                    <p className="text-xs text-neutral-500">Owner</p>
                    <p className="font-medium">{workstream.owner?.name}</p>
                  </div>
                  <div>
                    <p className="text-xs text-neutral-500">Deadline</p>
                    <p className="font-medium">{workstream.deadline}</p>
                  </div>
                  <div>
                    <p className="text-xs text-neutral-500">Score</p>
                    <p className="font-medium">{workstream.score}</p>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>
    </main>
  );
}

function MetricCard({
  icon: Icon,
  label,
  value,
}: {
  icon: React.ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
  label: string;
  value: string;
}) {
  return (
    <div className="rounded-lg border border-neutral-200 bg-white p-4 shadow-sm transition hover:border-neutral-300 hover:shadow-md">
      <span className="flex size-9 items-center justify-center rounded-lg bg-neutral-100 text-dd-red">
        <Icon className="size-5" aria-hidden={true} />
      </span>
      <p className="mt-3 text-2xl font-semibold tracking-tight">{value}</p>
      <p className="text-sm text-neutral-500">{label}</p>
    </div>
  );
}
