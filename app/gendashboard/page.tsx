import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import GeneralDashboardClient from "./general-dashboard-client";

export default async function GeneralDashboardPage() {
  const session = await auth();
  if (!session) redirect("/login?callbackUrl=%2Fgendashboard");

  const role = (session.user as { role?: string } | undefined)?.role;
  if (role === "admin" || role === "manager") redirect("/dashboard");
  if (role !== "consultant") redirect("/consultants?view=profile");

  return <GeneralDashboardClient initialRole="lynchpin" />;
}
