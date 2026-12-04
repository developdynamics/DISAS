import { getDashboardData } from "@/lib/dashboard-data";
import Image from "next/image";

const statusStyles = {
  low_load: "bg-sky-100 text-sky-800",
  balanced: "bg-emerald-100 text-emerald-800",
  high_load: "bg-amber-100 text-amber-900",
  overwhelmed: "bg-red-100 text-red-800",
};

export default async function ConsultantsPage() {
  const dashboard = await getDashboardData();

  return (
    <main className="space-y-5 px-4 py-6 lg:px-8">
      <div>
        <p className="text-sm font-medium text-neutral-500">Consultant management</p>
        <h2 className="mt-1 text-2xl font-semibold tracking-tight">Lynchpin profiles</h2>
      </div>

      <section className="grid gap-4 xl:grid-cols-2">
        {dashboard.consultants.map((consultant) => (
          <article key={consultant.id} className="rounded-xl border border-neutral-200 bg-white p-5 transition hover:border-neutral-300 hover:shadow-sm">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-neutral-200 pb-4">
              <div className="flex min-w-0 items-start gap-3">
                <span className="flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-full bg-neutral-900 text-sm font-bold text-white">
                  {consultant.image ? <Image src={consultant.image} alt="" width={56} height={56} unoptimized className="size-full object-cover" /> : consultant.initials}
                </span>
                <div className="min-w-0">
                  <h3 className="truncate text-lg font-semibold tracking-tight">{consultant.name}</h3>
                  <p className="text-sm text-neutral-500">{consultant.role}</p>
                  <p className="mt-1 text-sm font-medium text-dd-red">{consultant.primaryHome}</p>
                </div>
              </div>
              <span className={`rounded-full px-2 py-1 text-xs font-medium ${statusStyles[consultant.load.workloadStatus]}`}>
                {consultant.load.workloadStatus.replace("_", " ")}
              </span>
            </div>

            <p className="mt-4 text-sm leading-6 text-neutral-700">{consultant.corePurpose}</p>

            <div className="mt-5 grid gap-3 sm:grid-cols-3">
              <ProfileMetric label="Capacity" value={`${consultant.load.utilisation}%`} />
              <ProfileMetric label="Hours" value={`${consultant.allocatedHours}/${consultant.weeklyCapacityHours}`} />
              <ProfileMetric label="Workload score" value={consultant.load.workloadScore.toString()} />
            </div>

            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <ListBlock title="Key portfolios" items={consultant.keyPortfolios} />
              <ListBlock title="Strong seconds" items={consultant.strongSeconds} />
            </div>

            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <DecisionBlock title="Decide" value={consultant.decisionRights.decide} />
              <DecisionBlock title="Accountable" value={consultant.decisionRights.accountable} />
            </div>

            <p className="mt-4 text-sm font-semibold text-neutral-800">
              Commercial ambition:{" "}
              {new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(
                consultant.commercialAmbitionUsd
              )}
            </p>

            <div className="mt-5">
              <p className="text-xs font-semibold uppercase tracking-wider text-neutral-500">Assigned work</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {consultant.load.assignedWorkstreams.map((workstream) => (
                  <span key={workstream.id} className="rounded-md bg-neutral-100 px-2 py-1 text-xs font-medium text-neutral-700">
                    {workstream.name}
                  </span>
                ))}
              </div>
            </div>
          </article>
        ))}
      </section>
    </main>
  );
}

function ProfileMetric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-neutral-200 bg-neutral-50 p-3">
      <p className="text-lg font-semibold tracking-tight">{value}</p>
      <p className="text-xs text-neutral-500">{label}</p>
    </div>
  );
}

function ListBlock({ title, items }: { title: string; items: string[] }) {
  return (
    <div className="rounded-lg border border-neutral-200 bg-white p-3">
      <p className="text-xs font-semibold uppercase tracking-wider text-neutral-500">{title}</p>
      <ul className="mt-2 space-y-1.5 text-sm text-neutral-700">
        {items.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </div>
  );
}

function DecisionBlock({ title, value }: { title: string; value: string }) {
  return (
    <div className="rounded-lg border border-neutral-200 bg-neutral-50 p-3">
      <p className="text-xs font-semibold uppercase tracking-wider text-neutral-500">{title}</p>
      <p className="mt-2 text-sm leading-6 text-neutral-700">{value}</p>
    </div>
  );
}
