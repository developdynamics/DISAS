import { NextResponse } from "next/server";
import { getCapacityFlags } from "@/lib/capacity-planning";
import { getDashboardData } from "@/lib/dashboard-data";
import { auth } from "@/lib/auth";

export async function GET() {
  const session = await auth();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  return NextResponse.json({
    ...getDashboardData(),
    flags: getCapacityFlags(),
  });
}
