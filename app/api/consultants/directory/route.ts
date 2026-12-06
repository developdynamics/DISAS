import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/db";
import { consultants, users } from "@/db/schema";
import { getRequestIdentity } from "@/lib/request-auth";

export async function GET() {
  const identity = await getRequestIdentity();
  if (!identity) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const rows = await db.select({
    id: consultants.id,
    name: users.name,
    email: users.email,
    image: users.image,
    accessRole: users.role,
    jobTitle: consultants.jobTitle,
  }).from(consultants).innerJoin(users, eq(consultants.userId, users.id));
  return NextResponse.json(rows.map((row) => ({
    id: row.id,
    name: row.name?.trim() || row.email.split("@")[0],
    initials: row.name?.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]?.toUpperCase()).join("") || row.email[0].toUpperCase(),
    role: row.jobTitle,
    accessRole: row.accessRole,
    image: row.image,
  })));
}
