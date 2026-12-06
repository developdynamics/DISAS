import { getDashboardData } from "@/lib/dashboard-data";
import { LynchpinDirectory } from "./lynchpin-directory";

export default async function ConsultantsPage() {
  const dashboard = await getDashboardData();
  return <LynchpinDirectory consultants={dashboard.consultants} />;
}
