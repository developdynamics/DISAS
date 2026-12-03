import { NextResponse } from "next/server";
import { getCapacityFlags } from "@/lib/capacity-planning";
import { getDashboardData } from "@/lib/dashboard-data";
import { auth } from "@/lib/auth";
import { can } from "@/lib/permissions";

export async function GET() {
  const session = await auth();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const role = (session.user as { role?: "admin" | "manager" | "consultant" } | undefined)?.role;
  if (!can(role ?? "consultant", "dashboards:pillar")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const dashboard = await getDashboardData();
  return NextResponse.json({ ...dashboard, flags: getCapacityFlags(dashboard) });
}
