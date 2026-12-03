import { DashboardShell } from "@/components/dashboard-shell";
import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const session = await auth();
  if (!session) redirect("/login");

  const role = (session.user as { role?: string } | undefined)?.role;
  if (role !== "admin" && role !== "manager") redirect("/consultants?view=profile");

  return <DashboardShell>{children}</DashboardShell>;
}
