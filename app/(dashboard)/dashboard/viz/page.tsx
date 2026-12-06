import { DisasInsights } from "@/components/disas-insights";
import { getDashboardSummary } from "@/lib/dashboard-summary";

export default async function VizPage() {
  const summary = await getDashboardSummary();
  return <main className="space-y-5 px-4 py-6 lg:px-8"><DisasInsights summary={summary} title="Organisation delivery overview" /></main>;
}
