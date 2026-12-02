import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { users } from "@/db/schema";
import { auth } from "@/lib/auth";

const userSchema = z.object({
  name: z.string().min(2),
  email: z.string().email(),
  role: z.enum(["admin", "manager", "consultant"]).default("consultant"),
  image: z.string().url().optional(),
});

export async function GET() {
  const session = await auth();
  const role = (session?.user as any)?.role;

  if (!session || role !== "admin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const all = await db.query.users.findMany({ columns: { id: true, name: true, email: true, role: true, image: true } });
  return NextResponse.json(all);
}

export async function POST(req: NextRequest) {
  const session = await auth();
  const role = (session?.user as any)?.role;

  if (!session || role !== "admin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const parsed = userSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid user", issues: parsed.error.flatten() }, { status: 400 });
  }

  const [created] = await db.insert(users).values(parsed.data).returning({ id: users.id, name: users.name, email: users.email, role: users.role });
  return NextResponse.json(created, { status: 201 });
}
