import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/db";
import { googleCalendarConnections } from "@/db/schema";
import { getRequestIdentity } from "@/lib/request-auth";

export const runtime = "nodejs";

export async function GET() {
  const identity = await getRequestIdentity();
  if (!identity) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const connection = await db.query.googleCalendarConnections.findFirst({
    columns: { googleEmail: true },
    where: eq(googleCalendarConnections.userId, identity.userId),
  });
  return NextResponse.json({
    connected: Boolean(connection),
    email: connection?.googleEmail ?? null,
    configured: Boolean(process.env.GOOGLE_CALENDAR_CLIENT_ID && process.env.GOOGLE_CALENDAR_CLIENT_SECRET && process.env.GOOGLE_CALENDAR_TOKEN_ENCRYPTION_KEY),
  });
}
