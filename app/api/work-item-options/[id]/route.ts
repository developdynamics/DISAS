import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/db";
import { workItemOptions } from "@/db/schema";
import { getRequestIdentity } from "@/lib/request-auth";
import { isUuid } from "@/lib/http-validation";

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const identity = await getRequestIdentity();
  if (!identity) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (identity.role !== "admin") return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const { id } = await params;
  if (!isUuid(id)) return NextResponse.json({ error: "Invalid work item option id" }, { status: 400 });
  const [deleted] = await db.delete(workItemOptions).where(eq(workItemOptions.id, id)).returning({ id: workItemOptions.id });
  if (!deleted) return NextResponse.json({ error: "Work item option not found" }, { status: 404 });
  return NextResponse.json({ ok: true });
}
