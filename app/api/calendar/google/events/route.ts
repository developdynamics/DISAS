import { eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { googleCalendarConnections } from "@/db/schema";
import { getCalendarEventsForRange, syncGoogleCalendar } from "@/lib/google-calendar";
import { getRequestIdentity } from "@/lib/request-auth";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const identity = await getRequestIdentity();
  if (!identity) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const startValue = request.nextUrl.searchParams.get("start");
  const endValue = request.nextUrl.searchParams.get("end");
  const start = startValue ? new Date(startValue) : null;
  const end = endValue ? new Date(endValue) : null;
  if (!start || !end || Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end <= start || end.getTime() - start.getTime() > 15 * 24 * 60 * 60 * 1000) {
    return NextResponse.json({ error: "Provide a valid calendar range no longer than 15 days." }, { status: 400 });
  }

  const connection = await db.query.googleCalendarConnections.findFirst({ where: eq(googleCalendarConnections.userId, identity.userId) });
  if (!connection) return NextResponse.json({ connected: false, events: [] });

  try {
    await syncGoogleCalendar(connection, start, end);
    const events = await getCalendarEventsForRange(identity.userId, start, end);
    const latestConnection = await db.query.googleCalendarConnections.findFirst({
      columns: { googleEmail: true, lastSyncedAt: true },
      where: eq(googleCalendarConnections.userId, identity.userId),
    });
    return NextResponse.json({ connected: true, email: latestConnection?.googleEmail, lastSyncedAt: latestConnection?.lastSyncedAt, events });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Calendar sync failed.";
    return NextResponse.json({ connected: true, error: message }, { status: 502 });
  }
}
