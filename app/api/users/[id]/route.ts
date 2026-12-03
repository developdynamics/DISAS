import { count, eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { users } from "@/db/schema";
import { getRequestIdentity } from "@/lib/request-auth";
import { isUuid } from "@/lib/http-validation";

const patchSchema = z.object({
  name: z.string().trim().min(2).max(200).optional(),
  role: z.enum(["admin", "manager", "consultant"]).optional(),
  image: z.string().url().nullable().optional(),
}).refine((value) => Object.values(value).some((item) => item !== undefined), "Provide a field to update.");

async function isLastAdmin(userId: string) {
  const [adminCount] = await db.select({ value: count() }).from(users).where(eq(users.role, "admin"));
  const target = await db.query.users.findFirst({ columns: { role: true }, where: eq(users.id, userId) });
  return target?.role === "admin" && adminCount.value <= 1;
}

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const identity = await getRequestIdentity();
  if (!identity) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (identity.role !== "admin") return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const parsed = patchSchema.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: "Invalid user update", issues: parsed.error.flatten() }, { status: 400 });
  const { id } = await params;
  if (!isUuid(id)) return NextResponse.json({ error: "Invalid user id" }, { status: 400 });
  if (parsed.data.role && parsed.data.role !== "admin" && await isLastAdmin(id)) {
    return NextResponse.json({ error: "Cannot remove the last administrator" }, { status: 409 });
  }
  const [updated] = await db.update(users).set({ ...parsed.data, updatedAt: new Date() }).where(eq(users.id, id))
    .returning({ id: users.id, name: users.name, email: users.email, role: users.role, image: users.image });
  if (!updated) return NextResponse.json({ error: "User not found" }, { status: 404 });
  return NextResponse.json(updated);
}

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const identity = await getRequestIdentity();
  if (!identity) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (identity.role !== "admin") return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const { id } = await params;
  if (!isUuid(id)) return NextResponse.json({ error: "Invalid user id" }, { status: 400 });
  if (id === identity.userId) return NextResponse.json({ error: "You cannot delete your own account" }, { status: 409 });
  if (await isLastAdmin(id)) return NextResponse.json({ error: "Cannot delete the last administrator" }, { status: 409 });
  const [deleted] = await db.delete(users).where(eq(users.id, id)).returning({ id: users.id });
  if (!deleted) return NextResponse.json({ error: "User not found" }, { status: 404 });
  return NextResponse.json({ ok: true });
}
