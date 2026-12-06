import { eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { googleCalendarConnections, googleCalendarEvents } from "@/db/schema";
import { decryptCalendarToken } from "@/lib/google-calendar-crypto";
import { getRequestIdentity } from "@/lib/request-auth";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  const origin = request.headers.get("origin");
  if (origin && origin !== request.nextUrl.origin) return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  const identity = await getRequestIdentity();
  if (!identity) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const connection = await db.query.googleCalendarConnections.findFirst({ where: eq(googleCalendarConnections.userId, identity.userId) });
  if (connection) {
    try {
      await fetch("https://oauth2.googleapis.com/revoke", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({ token: decryptCalendarToken(connection.encryptedRefreshToken) }),
        cache: "no-store",
      });
    } catch {
      // Remove local access even if Google's revocation endpoint is unavailable.
    }
  }
  await db.delete(googleCalendarEvents).where(eq(googleCalendarEvents.userId, identity.userId));
  await db.delete(googleCalendarConnections).where(eq(googleCalendarConnections.userId, identity.userId));
  return NextResponse.json({ ok: true });
}
