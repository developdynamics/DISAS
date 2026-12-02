import { NextResponse } from "next/server";
import { getDashboardData } from "@/lib/dashboard-data";
import { auth } from "@/lib/auth";
import { can } from "@/lib/permissions";

export async function GET() {
  const session = await auth();
  const role = (session?.user as any)?.role;

  if (!session || !can(role, "dependencies:read")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  return NextResponse.json(getDashboardData().dependencies);
}
