"use client";

import Link from "next/link";
import { Bell, CheckCheck } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";

type Notification = { id: string; kind: string; title: string; body: string; href: string; readAt: string | null; createdAt: string };

function timeLabel(value: string) {
  const date = new Date(value);
  return date.toLocaleString("en", { dateStyle: "medium", timeStyle: "short" });
}

export function NotificationBell() {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<Notification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const root = useRef<HTMLDivElement>(null);

  const load = useCallback(async () => {
    try {
      const response = await fetch("/api/notifications", { cache: "no-store" });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error ?? "Notifications could not be loaded.");
      setItems(result.items ?? []);
      setUnreadCount(result.unreadCount ?? 0);
      setError("");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Notifications could not be loaded.");
    }
  }, []);

  useEffect(() => { void load(); const timer = window.setInterval(() => { if (!document.hidden) void load(); }, 60000); return () => window.clearInterval(timer); }, [load]);
  useEffect(() => {
    function onPointerDown(event: PointerEvent) { if (!root.current?.contains(event.target as Node)) setOpen(false); }
    function onKeyDown(event: KeyboardEvent) { if (event.key === "Escape") setOpen(false); }
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => { document.removeEventListener("pointerdown", onPointerDown); document.removeEventListener("keydown", onKeyDown); };
  }, []);

  async function markRead(id: string) {
    try {
      const response = await fetch("/api/notifications", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id }) });
      if (!response.ok) return;
      const wasUnread = items.some((item) => item.id === id && !item.readAt);
      setItems((current) => current.map((item) => item.id === id && !item.readAt ? { ...item, readAt: new Date().toISOString() } : item));
      if (wasUnread) setUnreadCount((count) => Math.max(0, count - 1));
    } catch {
      setError("This notification could not be marked read.");
    }
  }

  async function markAllRead() {
    setLoading(true);
    try {
      const response = await fetch("/api/notifications", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ markAllRead: true }) });
      if (response.ok) { const now = new Date().toISOString(); setItems((current) => current.map((item) => ({ ...item, readAt: item.readAt ?? now }))); setUnreadCount(0); }
      else setError("Notifications could not be marked read.");
    } catch { setError("Notifications could not be marked read."); }
    finally { setLoading(false); }
  }

  return <div ref={root} className="relative">
    <button type="button" onClick={() => { setOpen((value) => !value); if (!open) void load(); }} aria-label={`Notifications${unreadCount ? `, ${unreadCount} unread` : ""}`} aria-expanded={open} className="relative flex size-10 items-center justify-center rounded-lg border border-[var(--rule)] bg-[var(--panel)] text-[var(--ink)] hover:bg-[var(--panel-2)]">
      <Bell className="size-4" aria-hidden="true" />
      {unreadCount ? <span className="absolute -right-1 -top-1 grid min-h-5 min-w-5 place-items-center rounded-full bg-dd-red px-1 text-[10px] font-bold text-white">{unreadCount > 99 ? "99+" : unreadCount}</span> : null}
    </button>
    {open ? <section aria-label="Notifications" className="absolute right-0 top-12 z-50 w-[min(24rem,calc(100vw-2rem))] overflow-hidden rounded-xl border border-[var(--rule)] bg-[var(--panel)] shadow-xl">
      <header className="flex items-center justify-between border-b border-[var(--rule)] px-4 py-3"><div><h2 className="font-semibold">Notifications</h2><p className="text-xs text-[var(--ink-soft)]">{unreadCount} unread</p></div><button type="button" onClick={() => void markAllRead()} disabled={!unreadCount || loading} className="inline-flex items-center gap-1 text-xs font-medium text-dd-red disabled:opacity-50"><CheckCheck className="size-3.5" />Mark all read</button></header>
      <div className="max-h-[min(70vh,28rem)] overflow-y-auto">
        {error ? <p role="alert" className="p-4 text-sm text-red-700">{error}</p> : items.length ? items.map((item) => <Link key={item.id} href={item.href || "/gendashboard"} onClick={() => { setOpen(false); if (!item.readAt) void markRead(item.id); }} className={`block border-b border-[var(--rule)] px-4 py-3 transition hover:bg-[var(--panel-2)] ${item.readAt ? "opacity-70" : "bg-red-50/60"}`}><span className="flex items-start gap-2"><span className={`mt-1.5 size-2 shrink-0 rounded-full ${item.readAt ? "bg-transparent" : "bg-dd-red"}`} /><span className="min-w-0"><span className="block text-sm font-semibold">{item.title}</span><span className="mt-0.5 block text-sm text-[var(--ink-soft)]">{item.body}</span><time className="mt-1 block text-[11px] text-[var(--ink-faint)]">{timeLabel(item.createdAt)}</time></span></span></Link>) : <p className="p-6 text-center text-sm text-[var(--ink-soft)]">You’re all caught up.</p>}
      </div>
    </section> : null}
  </div>;
}
