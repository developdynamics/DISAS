import { and, eq, gt, lt, sql } from "drizzle-orm";
import { db } from "@/db";
import { googleCalendarConnections, googleCalendarEvents } from "@/db/schema";
import { decryptCalendarToken, encryptCalendarToken } from "@/lib/google-calendar-crypto";

type GoogleEvent = {
  id?: string;
  status?: string;
  summary?: string;
  start?: { dateTime?: string; date?: string };
  end?: { dateTime?: string; date?: string };
  htmlLink?: string;
  conferenceData?: { entryPoints?: Array<{ entryPointType?: string; uri?: string }> };
};

function calendarDate(value?: { dateTime?: string; date?: string }) {
  if (value?.dateTime) return { date: new Date(value.dateTime), allDay: false };
  if (value?.date) return { date: new Date(`${value.date}T00:00:00.000Z`), allDay: true };
  return null;
}

async function refreshedAccessToken(connection: typeof googleCalendarConnections.$inferSelect) {
  if (connection.encryptedAccessToken && connection.accessTokenExpiresAt && connection.accessTokenExpiresAt.getTime() > Date.now() + 60_000) {
    return decryptCalendarToken(connection.encryptedAccessToken);
  }

  const clientId = process.env.GOOGLE_CALENDAR_CLIENT_ID?.trim();
  const clientSecret = process.env.GOOGLE_CALENDAR_CLIENT_SECRET?.trim();
  if (!clientId || !clientSecret) throw new Error("Google Calendar OAuth credentials are not configured.");
  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      refresh_token: decryptCalendarToken(connection.encryptedRefreshToken),
      grant_type: "refresh_token",
    }),
    cache: "no-store",
  });
  const tokens = await response.json();
  if (!response.ok || typeof tokens.access_token !== "string") {
    throw new Error(tokens.error === "invalid_grant" ? "Google access was revoked or expired. Disconnect and reconnect your calendar." : "Could not refresh Google Calendar access.");
  }

  await db.update(googleCalendarConnections).set({
    encryptedAccessToken: encryptCalendarToken(tokens.access_token),
    accessTokenExpiresAt: new Date(Date.now() + Number(tokens.expires_in ?? 3600) * 1000),
    updatedAt: new Date(),
  }).where(eq(googleCalendarConnections.userId, connection.userId));
  return tokens.access_token as string;
}

async function googleRequest(url: URL, accessToken: string) {
  return fetch(url, { headers: { Authorization: `Bearer ${accessToken}` }, cache: "no-store" });
}

export async function syncGoogleCalendar(connection: typeof googleCalendarConnections.$inferSelect, rangeStart: Date, rangeEnd: Date) {
  const accessToken = await refreshedAccessToken(connection);
  const events: GoogleEvent[] = [];
  let pageToken: string | undefined;

  do {
    const url = new URL("https://www.googleapis.com/calendar/v3/calendars/primary/events");
    url.searchParams.set("singleEvents", "true");
    url.searchParams.set("maxResults", "2500");
    url.searchParams.set("timeMin", rangeStart.toISOString());
    url.searchParams.set("timeMax", rangeEnd.toISOString());
    if (pageToken) url.searchParams.set("pageToken", pageToken);
    const response = await googleRequest(url, accessToken);
    const payload = await response.json();
    if (!response.ok) throw new Error(payload.error?.message ?? "Google Calendar could not be synchronized.");
    events.push(...((payload.items ?? []) as GoogleEvent[]));
    pageToken = payload.nextPageToken;
  } while (pageToken);

  // Replace only this requested week after a successful Google response. Event details
  // outside the displayed date range are never copied into the app database.
  await db.delete(googleCalendarEvents).where(and(
    eq(googleCalendarEvents.userId, connection.userId),
    lt(googleCalendarEvents.startAt, rangeEnd),
    gt(googleCalendarEvents.endAt, rangeStart),
  ));
  const rows = events.flatMap((event) => {
    const start = calendarDate(event.start);
    const end = calendarDate(event.end);
    if (!event.id || !start || !end || Number.isNaN(start.date.getTime()) || Number.isNaN(end.date.getTime())) return [];
    const meetUrl = event.conferenceData?.entryPoints?.find((entry) => entry.entryPointType === "video")?.uri ?? null;
    return [{
      userId: connection.userId,
      eventId: event.id,
      title: event.summary?.trim() || "Untitled event",
      startAt: start.date,
      endAt: end.date,
      allDay: start.allDay,
      eventUrl: event.htmlLink ?? null,
      meetUrl,
      updatedAt: new Date(),
    }];
  });
  for (let index = 0; index < rows.length; index += 100) {
    const chunk = rows.slice(index, index + 100);
    await db.insert(googleCalendarEvents).values(chunk).onConflictDoUpdate({
      target: [googleCalendarEvents.userId, googleCalendarEvents.eventId],
      set: {
        title: sql`excluded.title`,
        startAt: sql`excluded.start_at`,
        endAt: sql`excluded.end_at`,
        allDay: sql`excluded.all_day`,
        eventUrl: sql`excluded.event_url`,
        meetUrl: sql`excluded.meet_url`,
        updatedAt: sql`excluded.updated_at`,
      },
    });
  }
  await db.update(googleCalendarConnections).set({
    lastSyncedAt: new Date(),
    updatedAt: new Date(),
  }).where(eq(googleCalendarConnections.userId, connection.userId));
}

export async function getCalendarEventsForRange(userId: string, start: Date, end: Date) {
  return db.select({
    id: googleCalendarEvents.eventId,
    title: googleCalendarEvents.title,
    start: googleCalendarEvents.startAt,
    end: googleCalendarEvents.endAt,
    allDay: googleCalendarEvents.allDay,
    eventUrl: googleCalendarEvents.eventUrl,
    meetUrl: googleCalendarEvents.meetUrl,
  }).from(googleCalendarEvents).where(and(
    eq(googleCalendarEvents.userId, userId),
    lt(googleCalendarEvents.startAt, end),
    gt(googleCalendarEvents.endAt, start),
  )).orderBy(googleCalendarEvents.startAt);
}
