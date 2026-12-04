import { asc } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { workItemOptions } from "@/db/schema";
import { getRequestIdentity } from "@/lib/request-auth";

const optionSchema = z.object({
  category: z.string().trim().min(2).max(100),
  name: z.string().trim().min(2).max(300),
});

export async function GET() {
  const identity = await getRequestIdentity();
  if (!identity) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  return NextResponse.json(await db.select().from(workItemOptions).orderBy(asc(workItemOptions.category), asc(workItemOptions.name)));
}

export async function POST(req: NextRequest) {
  const identity = await getRequestIdentity();
  if (!identity) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (identity.role !== "admin") return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const parsed = optionSchema.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: "Invalid work item option", issues: parsed.error.flatten() }, { status: 400 });
  const [created] = await db.insert(workItemOptions).values(parsed.data).onConflictDoNothing().returning();
  if (!created) return NextResponse.json({ error: "That work item already exists in this category." }, { status: 409 });
  return NextResponse.json(created, { status: 201 });
}
