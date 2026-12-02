import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { consultants } from "@/db/schema";
import { auth } from "@/lib/auth";
import { can } from "@/lib/permissions";

export async function GET() {
  const session = await auth();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const all = await db.query.consultants.findMany();
  return NextResponse.json(all);
}

export async function POST(req: NextRequest) {
  const session = await auth();
  const role = (session?.user as any)?.role;
  if (!session || !can(role, "consultants:write")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await req.json();
  const [created] = await db.insert(consultants).values(body).returning();
  return NextResponse.json(created, { status: 201 });
}
