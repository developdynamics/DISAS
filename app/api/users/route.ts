import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { consultants, users } from "@/db/schema";
import { auth } from "@/lib/auth";

const userSchema = z.object({
  name: z.string().trim().min(2).max(200),
  email: z.string().trim().email().toLowerCase().refine((email) => email.endsWith("@dd.africa"), "Use a @dd.africa email address."),
  role: z.enum(["admin", "manager", "consultant"]).default("consultant"),
  image: z.string().url().optional(),
  jobTitle: z.string().trim().min(2).max(200).optional(),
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

  const [created] = await db.insert(users).values({
    name: parsed.data.name,
    email: parsed.data.email,
    role: parsed.data.role,
    image: parsed.data.image,
  }).onConflictDoNothing({ target: users.email }).returning({ id: users.id, name: users.name, email: users.email, role: users.role });
  if (!created) return NextResponse.json({ error: "A user with this email already exists" }, { status: 409 });

  await db.insert(consultants).values({
    userId: created.id,
    jobTitle: parsed.data.jobTitle ?? (created.role === "admin" ? "Administrator" : created.role === "manager" ? "Manager" : "Lynchpin"),
  });
  return NextResponse.json(created, { status: 201 });
}
