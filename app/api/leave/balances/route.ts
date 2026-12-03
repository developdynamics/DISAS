import { eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { leaveBalances } from "@/db/schema";
import { can } from "@/lib/permissions";
import { getConsultantIdForUser, getRequestIdentity } from "@/lib/request-auth";

const balanceSchema = z.object({
  consultantId: z.string().uuid(),
  leaveType: z.enum(["annual", "sick", "compassionate", "study", "unpaid", "off_day", "other"]),
  year: z.number().int().min(2000).max(2200),
  entitledDays: z.number().finite().nonnegative(),
  usedDays: z.number().finite().nonnegative().default(0),
});

export async function GET(req: NextRequest) {
  const identity = await getRequestIdentity();
  if (!identity) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const yearText = req.nextUrl.searchParams.get("year");
  const year = yearText === null ? undefined : Number(yearText);
  if (yearText !== null && (!Number.isInteger(year) || year! < 2000 || year! > 2200)) {
    return NextResponse.json({ error: "Invalid year" }, { status: 400 });
  }

  if (can(identity.role, "leave:balances:read")) {
    const rows = await db.query.leaveBalances.findMany({
      where: year === undefined ? undefined : (table, { eq }) => eq(table.year, year),
    });
    return NextResponse.json(rows);
  }
  if (!can(identity.role, "leave:balances:read:self")) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const consultantId = await getConsultantIdForUser(identity.userId);
  if (!consultantId) return NextResponse.json({ error: "Consultant profile is not provisioned" }, { status: 409 });
  const rows = await db.query.leaveBalances.findMany({
    where: (table, { and, eq }) => year === undefined
      ? eq(table.consultantId, consultantId)
      : and(eq(table.consultantId, consultantId), eq(table.year, year)),
  });
  return NextResponse.json(rows);
}

export async function PUT(req: NextRequest) {
  const identity = await getRequestIdentity();
  if (!identity) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (identity.role !== "admin") return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const parsed = balanceSchema.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: "Invalid leave balance", issues: parsed.error.flatten() }, { status: 400 });

  const [saved] = await db.insert(leaveBalances).values(parsed.data).onConflictDoUpdate({
    target: [leaveBalances.consultantId, leaveBalances.leaveType, leaveBalances.year],
    set: { entitledDays: parsed.data.entitledDays, usedDays: parsed.data.usedDays },
  }).returning();
  return NextResponse.json(saved);
}
