import { getDashboardData } from "@/lib/dashboard-data";
import { DependencyExplorer } from "./dependency-explorer";

export default async function DependenciesPage() {
  const dashboard = await getDashboardData();

  return (
    <main className="space-y-5 px-4 py-6 lg:px-8">
      <div>
        <p className="text-sm font-medium text-neutral-500">Dependency showcase</p>
        <h2 className="mt-1 text-2xl font-semibold tracking-tight">Consultant dependency map</h2>
        <p className="mt-2 max-w-xl text-sm leading-6 text-neutral-600">
          Pick someone to see who relies on them. Pick one of those people to see who relies on them, and keep going down the chain.
        </p>
      </div>

      <DependencyExplorer dashboard={dashboard} />
    </main>
  );
}
