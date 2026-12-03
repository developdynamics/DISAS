import { CalendarDays, CircleDot, UsersRound } from "lucide-react";
import { getDashboardData } from "@/lib/dashboard-data";

const domainLabels = {
  pillar: "Pillar",
  client: "Client",
  internal_ops: "Internal Ops",
};

export default async function WorkstreamsPage() {
  const dashboard = await getDashboardData();

  return (
    <main className="space-y-5 px-4 py-6 lg:px-8">
      <div>
        <p className="text-sm font-medium text-neutral-500">Workstream and project management</p>
        <h2 className="mt-1 text-2xl font-semibold tracking-tight">Outputs, activities and milestones</h2>
      </div>

      <section className="grid gap-4">
        {dashboard.workstreams.map((workstream) => (
          <article key={workstream.id} className="rounded-xl border border-neutral-200 bg-white p-5 transition hover:border-neutral-300 hover:shadow-sm">
            <div className="grid gap-4 xl:grid-cols-[1fr_320px]">
              <div>
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-neutral-200 pb-4">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-dd-red">{domainLabels[workstream.domain]}</p>
                    <h3 className="mt-1 text-xl font-semibold tracking-tight">{workstream.name}</h3>
                    <p className="mt-1 text-sm text-neutral-500">{workstream.portfolioOrProject}</p>
                  </div>
                  <span className="rounded-full bg-neutral-100 px-3 py-1 text-xs font-semibold">{workstream.status.replace("_", " ")}</span>
                </div>

                <div className="mt-5 grid gap-3 sm:grid-cols-3">
                  <InfoPill icon={UsersRound} label="Owner" value={workstream.owner?.name ?? "Unassigned"} />
                  <InfoPill icon={CalendarDays} label="Deadline" value={workstream.deadline} />
                  <InfoPill icon={CircleDot} label="Score" value={workstream.score.toString()} />
                </div>

                <div className="mt-5">
                  <p className="text-xs font-semibold uppercase tracking-wider text-neutral-500">Activities</p>
                  <div className="mt-3 overflow-hidden rounded-lg border border-neutral-200">
                    {workstream.activities.map((activity) => (
                      <div key={activity.name} className="grid gap-2 border-b border-neutral-200 p-3 text-sm last:border-b-0 md:grid-cols-[1fr_160px_120px]">
                        <span className="font-medium">{activity.name}</span>
                        <span className="text-neutral-600">
                          {dashboard.consultants.find((consultant) => consultant.id === activity.assigneeId)?.name}
                        </span>
                        <span className="text-neutral-500">{activity.dueDate}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <aside className="rounded-xl border border-neutral-200 bg-neutral-50 p-4">
                <p className="text-xs font-semibold uppercase tracking-wider text-neutral-500">Effort inputs</p>
                <div className="mt-3 space-y-3 text-sm">
                  <EffortRow label="Complexity" value={workstream.complexity} />
                  <EffortRow label="Stakeholders" value={workstream.stakeholderIntensity} />
                  <EffortRow label="Urgency" value={workstream.deliveryUrgency} />
                  <EffortRow label="Time requirement" value={`${workstream.timeRequirementHours} hrs`} />
                  <EffortRow label="Recurrence" value={workstream.recurrence.replace("_", " ")} />
                </div>
                <p className="mt-5 text-xs font-semibold uppercase tracking-wider text-neutral-500">Supporting staff</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {workstream.supporting.map((consultant) => (
                    <span key={consultant?.id} className="rounded-md bg-white px-2 py-1 text-xs font-medium text-neutral-700">
                      {consultant?.name}
                    </span>
                  ))}
                </div>
              </aside>
            </div>
          </article>
        ))}
      </section>
    </main>
  );
}


function InfoPill({
  icon: Icon,
  label,
  value,
}: {
  icon: React.ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
  label: string;
  value: string;
}) {
  return (
    <div className="rounded-lg border border-neutral-200 bg-neutral-50 p-3">
      <span className="flex size-8 items-center justify-center rounded-lg bg-white text-dd-red">
        <Icon className="size-4" aria-hidden={true} />
      </span>
      <p className="mt-2 text-sm font-semibold">{value}</p>
      <p className="text-xs text-neutral-500">{label}</p>
    </div>
  );
}

function EffortRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-lg bg-white px-3 py-2">
      <span className="text-neutral-500">{label}</span>
      <span className="font-medium capitalize">{value}</span>
    </div>
  );
}
