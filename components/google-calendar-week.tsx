"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { CalendarDays, ExternalLink, RefreshCw } from "lucide-react";

type CalendarEvent = {
  id: string;
  title: string;
  start: string;
  end: string;
  allDay: boolean;
  eventUrl: string | null;
  meetUrl: string | null;
};

type CalendarResponse = {
  connected: boolean;
  email?: string;
  events?: CalendarEvent[];
  error?: string;
};

const weekRequestCache = new Map<string, { requestedAt: number; request: Promise<CalendarResponse> }>();

const dayFormatter = new Intl.DateTimeFormat("en", { timeZone: "Africa/Nairobi", weekday: "long", day: "numeric", month: "short" });
const timeFormatter = new Intl.DateTimeFormat("en", { timeZone: "Africa/Nairobi", hour: "numeric", minute: "2-digit" });

function weekRange(year: number, month: number, week: number) {
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const firstDay = (week - 1) * 7 + 1;
  const afterLastDay = week === 4 ? lastDay + 1 : firstDay + 7;
  // Calendar periods are defined in East Africa time (UTC+3).
  return {
    start: new Date(Date.UTC(year, month - 1, firstDay) - 3 * 60 * 60 * 1000),
    end: new Date(Date.UTC(year, month - 1, afterLastDay) - 3 * 60 * 60 * 1000),
  };
}

export function GoogleCalendarWeek({ year, month, week }: { year: number; month: number; week: number }) {
  const range = useMemo(() => weekRange(year, month, week), [year, month, week]);
  const [calendar, setCalendar] = useState<CalendarResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadCalendar = useCallback(async (force = false) => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ start: range.start.toISOString(), end: range.end.toISOString() });
      const key = `${range.start.toISOString()}:${range.end.toISOString()}`;
      const cached = weekRequestCache.get(key);
      let request = !force && cached && Date.now() - cached.requestedAt < 60_000 ? cached.request : null;
      if (!request) {
        request = fetch(`/api/calendar/google/events?${params}`, { cache: "no-store" }).then(async (response) => {
          const result = await response.json();
          if (!response.ok) throw new Error(result.error ?? "Calendar could not be loaded.");
          return result as CalendarResponse;
        });
        weekRequestCache.set(key, { requestedAt: Date.now(), request });
      }
      setCalendar(await request);
    } catch (error) {
      const key = `${range.start.toISOString()}:${range.end.toISOString()}`;
      weekRequestCache.delete(key);
      setCalendar({ connected: false, error: error instanceof Error ? error.message : "Calendar could not be loaded." });
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [range]);

  useEffect(() => { void loadCalendar(); }, [loadCalendar]);
  useEffect(() => {
    const onDisconnected = () => {
      weekRequestCache.delete(`${range.start.toISOString()}:${range.end.toISOString()}`);
      setCalendar({ connected: false });
    };
    window.addEventListener("google-calendar-disconnected", onDisconnected);
    return () => window.removeEventListener("google-calendar-disconnected", onDisconnected);
  }, [range]);
  const events = calendar?.events ?? [];
  return (
    <section className="mt-3 rounded-md border border-[var(--rule)] bg-[var(--panel-2)] p-3" aria-label={`Calendar events for Week ${week}`}>
      <header className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-semibold"><CalendarDays className="size-4 text-dd-red" aria-hidden="true" />Calendar · Week {week}<span className="font-normal text-[var(--ink-soft)]">(East Africa time){calendar?.email ? ` · ${calendar.email}` : ""}</span></div>
        <div className="flex items-center gap-3">
          {calendar?.connected ? <button type="button" disabled={loading} onClick={() => { setRefreshing(true); void loadCalendar(true); }} aria-label="Sync calendar now" className="text-[var(--ink-soft)] disabled:opacity-50"><RefreshCw className={`size-3.5 ${refreshing ? "animate-spin" : ""}`} /></button> : null}
        </div>
      </header>

      {loading ? <p className="mt-2 text-xs text-[var(--ink-soft)]">Loading calendar…</p> : null}
      {!loading && !calendar?.connected && !calendar?.error ? <p className="mt-2 text-xs text-[var(--ink-soft)]">Use the calendar connection above to show daily events and Meet links in this week.</p> : null}
      {!loading && !calendar?.connected && calendar?.error ? <p role="alert" className="mt-2 text-xs text-red-700">{calendar.error}</p> : null}
      {!loading && calendar?.connected && calendar.error ? <p role="alert" className="mt-2 text-xs text-red-700">{calendar.error}</p> : null}
      {!loading && calendar?.connected && !calendar.error && !events.length ? <p className="mt-2 text-xs text-[var(--ink-soft)]">No calendar events in Week {week}.</p> : null}
      {!loading && calendar?.connected && events.length ? <ul className="mt-2 divide-y divide-[var(--rule)]">{events.map((event) => (
        <li key={event.id} className="flex flex-wrap items-center justify-between gap-2 py-2 first:pt-0 last:pb-0">
          <div className="min-w-0">
            <p className="truncate text-xs font-medium">{event.title}</p>
            <p className="text-[11px] text-[var(--ink-soft)]">{dayFormatter.format(new Date(event.start))}{event.allDay ? " · All day" : ` · ${timeFormatter.format(new Date(event.start))}–${timeFormatter.format(new Date(event.end))}`}</p>
          </div>
          <div className="flex gap-3 text-xs">{event.meetUrl ? <a href={event.meetUrl} target="_blank" rel="noreferrer" className="font-medium text-dd-red">Join Meet</a> : null}{event.eventUrl ? <a href={event.eventUrl} target="_blank" rel="noreferrer" aria-label={`Open ${event.title} in Google Calendar`} className="text-[var(--ink-soft)]"><ExternalLink className="size-3.5" /></a> : null}</div>
        </li>
      ))}</ul> : null}
    </section>
  );
}
