import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";

export default async function GeneralDashboardPage() {
  const session = await auth();
  if (!session) redirect("/login?callbackUrl=%2Fgendashboard");

  const role = (session.user as { role?: string } | undefined)?.role;
  if (role === "admin" || role === "manager") redirect("/dashboard");
  redirect("/consultants?view=dashboard");
}
