"use client";

import { useEffect, useState } from "react";
import { CalendarDays, Unlink } from "lucide-react";

type Connection = { connected: boolean; email?: string | null; configured?: boolean };

function callbackNotice() {
  const messages: Record<string, string> = {
    connected: "Google Calendar connected.",
    "not-configured": "Google Calendar setup is missing OAuth credentials or the token encryption key.",
    "email-mismatch": "Connect using the same Google email address as your DISAS account.",
    "refresh-token-missing": "Google didn’t return offline access. Remove DISAS from your Google account permissions, then connect again.",
    "state-error": "The connection expired. Please start it again.",
    "token-error": "Google couldn’t finish the connection. Check the OAuth redirect URL.",
    "account-error": "Google didn’t confirm the account email. Try again with your work account.",
    cancelled: "Google Calendar connection was cancelled.",
    "connection-error": "Couldn’t save the Google Calendar connection. Please try again.",
  };
  return messages[new URLSearchParams(window.location.search).get("calendar") ?? ""] ?? "";
}

export function GoogleCalendarConnection() {
  const [connection, setConnection] = useState<Connection | null>(null);
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  async function refresh() {
    const response = await fetch("/api/calendar/google/connection", { cache: "no-store" });
    if (response.ok) setConnection(await response.json());
  }

  useEffect(() => {
    setNotice(callbackNotice());
    void refresh();
  }, []);

  async function disconnect() {
    setBusy(true);
    try {
      const response = await fetch("/api/calendar/google/disconnect", { method: "POST" });
      if (response.ok) {
        setConnection({ connected: false, configured: connection?.configured });
        window.dispatchEvent(new Event("google-calendar-disconnected"));
        setNotice("Google Calendar disconnected.");
      } else setNotice("Could not disconnect Google Calendar. Try again.");
    } catch {
      setNotice("Could not disconnect Google Calendar. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return <div className="flex flex-wrap items-center gap-2">
    {connection?.connected ? <>
      <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--rule)] px-2.5 py-1 text-xs text-[var(--ink-soft)]"><CalendarDays className="size-3.5" />{connection.email}</span>
      <button type="button" disabled={busy} onClick={() => void disconnect()} className="inline-flex items-center gap-1 text-xs text-[var(--ink-soft)] hover:text-red-700 disabled:opacity-50"><Unlink className="size-3.5" />Disconnect</button>
    </> : <a href="/api/calendar/google/connect" className="inline-flex items-center gap-1.5 rounded-md border border-[var(--rule)] bg-[var(--panel)] px-2.5 py-1.5 text-xs font-medium"><CalendarDays className="size-3.5" />Connect Google Calendar</a>}
    {notice ? <span role="status" className="w-full text-xs text-amber-800">{notice}</span> : null}
    {connection && !connection.configured && !connection.connected ? <span className="w-full text-xs text-[var(--ink-soft)]">Server OAuth credentials are still needed.</span> : null}
  </div>;
}
