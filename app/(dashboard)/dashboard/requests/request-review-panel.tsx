"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

type LeaveRequest = {
  id: string; consultantId: string; leaveType: string; startDate: string; endDate: string;
  status: string; workloadSupportNote: string | null; managerNote: string | null; hrNote: string | null;
};
type OperationalRequest = {
  id: string; consultantId: string; type: string; purpose: string; budgetEstimate: number;
  status: string; leadNote: string | null; financeNote: string | null;
};
type IsrTicket = {
  id: string; requesterId: string; subject: string; description: string; category: string | null;
  status: "open" | "in_progress" | "resolved" | "closed"; assignedToId: string | null;
};
type Consultant = { id: string; name: string; initials: string; role: string };
type ReviewTab = "leave" | "operational" | "isr";

function dateLabel(value: string) {
  return new Date(value).toLocaleDateString("en", { day: "numeric", month: "short", year: "numeric" });
}
function statusLabel(value: string) {
  return value.replaceAll("_", " ");
}

export function RequestReviewPanel({ isAdmin }: { isAdmin: boolean }) {
  const [tab, setTab] = useState<ReviewTab>("leave");
  const [leaveRequests, setLeaveRequests] = useState<LeaveRequest[]>([]);
  const [operationalRequests, setOperationalRequests] = useState<OperationalRequest[]>([]);
  const [tickets, setTickets] = useState<IsrTicket[]>([]);
  const [consultants, setConsultants] = useState<Consultant[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState("");
  const consultantById = useMemo(() => new Map(consultants.map((item) => [item.id, item])), [consultants]);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const responses = await Promise.all([
        fetch("/api/leave", { cache: "no-store" }),
        fetch("/api/operational-requests", { cache: "no-store" }),
        fetch("/api/isr", { cache: "no-store" }),
        fetch("/api/consultants/directory", { cache: "no-store" }),
      ]);
      const failed = responses.find((response) => !response.ok);
      if (failed) throw new Error(failed.status === 401 ? "Your session has expired. Sign in again." : "Could not load review queues.");
      const [leave, operational, isr, directory] = await Promise.all(responses.map((response) => response.json()));
      setLeaveRequests(leave);
      setOperationalRequests(operational);
      setTickets(isr);
      setConsultants(directory);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not load review queues.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  async function patch(path: string, body: unknown) {
    setBusyId(path);
    setError("");
    try {
      const response = await fetch(path, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error ?? "The update could not be saved.");
      await load();
      return true;
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "The update could not be saved.");
      return false;
    } finally {
      setBusyId("");
    }
  }

  const tabs: Array<{ id: ReviewTab; label: string; count: number }> = [
    { id: "leave", label: "Out of Office", count: leaveRequests.filter((item) => item.status === "pending_manager" || (isAdmin && item.status === "pending_hr")).length },
    { id: "operational", label: "Operational", count: operationalRequests.filter((item) => item.status === "pending_lead" || (isAdmin && item.status === "pending_finance")).length },
    { id: "isr", label: "ISR tickets", count: tickets.filter((item) => item.status === "open" || item.status === "in_progress").length },
  ];

  return (
    <main className="space-y-5 px-4 py-6 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-neutral-500">Manager review queues</p>
          <h2 className="mt-1 text-2xl font-semibold tracking-tight">Requests and service tickets</h2>
        </div>
        <button type="button" onClick={() => void load()} disabled={loading} className="rounded-md border border-neutral-200 bg-white px-3 py-2 text-sm font-medium hover:bg-neutral-50 disabled:opacity-50">Refresh</button>
      </div>

      <nav className="flex flex-wrap gap-2" aria-label="Request queues">
        {tabs.map((item) => (
          <button key={item.id} type="button" onClick={() => setTab(item.id)} aria-pressed={tab === item.id} className={"rounded-lg border px-3 py-2 text-sm font-medium " + (tab === item.id ? "border-dd-red bg-red-50 text-dd-red" : "border-neutral-200 bg-white text-neutral-700 hover:bg-neutral-50")}>
            {item.label}<span className="ml-2 rounded-full bg-neutral-100 px-2 py-0.5 text-xs text-neutral-700">{item.count}</span>
          </button>
        ))}
      </nav>

      {error ? <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">{error}</p> : null}
      {loading ? <p className="rounded-xl border border-neutral-200 bg-white p-5 text-sm text-neutral-500">Loading requests…</p> : null}

      {!loading && tab === "leave" ? (
        <section className="grid gap-3">
          {leaveRequests.map((request) => {
            const stage = request.status === "pending_manager" ? "manager" : request.status === "pending_hr" && isAdmin ? "hr" : null;
            const requester = consultantById.get(request.consultantId)?.name ?? "Consultant";
            const path = "/api/leave/" + request.id;
            return (
              <article key={request.id} className="rounded-xl border border-neutral-200 bg-white p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h3 className="font-semibold">{requester} · {request.leaveType.replaceAll("_", " ")}</h3>
                    <p className="mt-1 text-sm text-neutral-600">{dateLabel(request.startDate)} – {dateLabel(request.endDate)}</p>
                    {request.workloadSupportNote ? <p className="mt-2 text-sm text-neutral-600">Coverage: {request.workloadSupportNote}</p> : null}
                    {request.managerNote ? <p className="mt-2 text-sm text-neutral-600">Manager note: {request.managerNote}</p> : null}
                    {request.hrNote ? <p className="mt-1 text-sm text-neutral-600">HR note: {request.hrNote}</p> : null}
                  </div>
                  <span className="rounded-full bg-neutral-100 px-3 py-1 text-xs font-semibold capitalize">{statusLabel(request.status)}</span>
                </div>
                {stage ? <div className="mt-4 flex flex-wrap gap-2">
                  <ReviewButton label="Approve" busy={busyId === path} onClick={() => void patch(path, { stage, decision: "approve" })} />
                  {stage === "manager" ? <ReviewButton label="Request changes" busy={busyId === path} onClick={() => void patch(path, { stage, decision: "request_adjustment", note: "Please update the request details." })} /> : null}
                  <ReviewButton label="Decline" tone="danger" busy={busyId === path} onClick={() => void patch(path, { stage, decision: "decline" })} />
                </div> : null}
              </article>
            );
          })}
          {!leaveRequests.length ? <EmptyState>There are no Out of Office requests.</EmptyState> : null}
        </section>
      ) : null}

      {!loading && tab === "operational" ? (
        <section className="grid gap-3">
          {operationalRequests.map((request) => {
            const stage = request.status === "pending_lead" ? "lead" : request.status === "pending_finance" && isAdmin ? "finance" : null;
            const requester = consultantById.get(request.consultantId)?.name ?? "Consultant";
            const path = "/api/operational-requests/" + request.id;
            return (
              <article key={request.id} className="rounded-xl border border-neutral-200 bg-white p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h3 className="font-semibold">{requester} · {request.type.replaceAll("_", " ")}</h3>
                    <p className="mt-1 text-sm text-neutral-700">{request.purpose}</p>
                    <p className="mt-2 text-sm text-neutral-600">Estimated budget: {new Intl.NumberFormat("en", { style: "currency", currency: "KES" }).format(request.budgetEstimate)}</p>
                    {request.leadNote ? <p className="mt-2 text-sm text-neutral-600">Lead note: {request.leadNote}</p> : null}
                    {request.financeNote ? <p className="mt-1 text-sm text-neutral-600">Finance note: {request.financeNote}</p> : null}
                  </div>
                  <span className="rounded-full bg-neutral-100 px-3 py-1 text-xs font-semibold capitalize">{statusLabel(request.status)}</span>
                </div>
                {stage ? <div className="mt-4 flex flex-wrap gap-2">
                  <ReviewButton label="Approve" busy={busyId === path} onClick={() => void patch(path, { stage, decision: "approve" })} />
                  <ReviewButton label="Decline" tone="danger" busy={busyId === path} onClick={() => void patch(path, { stage, decision: "decline" })} />
                </div> : null}
              </article>
            );
          })}
          {!operationalRequests.length ? <EmptyState>There are no operational requests.</EmptyState> : null}
        </section>
      ) : null}

      {!loading && tab === "isr" ? (
        <section className="grid gap-3">
          {tickets.map((ticket) => {
            const requester = consultantById.get(ticket.requesterId)?.name ?? "Consultant";
            return (
              <article key={ticket.id} className="rounded-xl border border-neutral-200 bg-white p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h3 className="font-semibold">{ticket.subject}</h3>
                    <p className="mt-1 text-sm text-neutral-500">{requester} · {ticket.category ?? "Uncategorised"}</p>
                    <p className="mt-2 whitespace-pre-wrap text-sm text-neutral-700">{ticket.description}</p>
                  </div>
                  <span className="rounded-full bg-neutral-100 px-3 py-1 text-xs font-semibold capitalize">{statusLabel(ticket.status)}</span>
                </div>
                <div className="mt-4 flex flex-wrap gap-2">
                  <select aria-label={"Assignee for " + ticket.subject} value={ticket.assignedToId ?? ""} onChange={(event) => void patch("/api/isr/" + ticket.id, { assignedToId: event.target.value || null })} className="rounded-md border border-neutral-200 bg-white px-3 py-2 text-sm">
                    <option value="">Unassigned</option>
                    {consultants.map((consultant) => <option key={consultant.id} value={consultant.id}>{consultant.name}</option>)}
                  </select>
                  <select aria-label={"Status for " + ticket.subject} value={ticket.status} onChange={(event) => void patch("/api/isr/" + ticket.id, { status: event.target.value })} className="rounded-md border border-neutral-200 bg-white px-3 py-2 text-sm">
                    <option value="open">Open</option><option value="in_progress">In progress</option><option value="resolved">Resolved</option><option value="closed">Closed</option>
                  </select>
                </div>
              </article>
            );
          })}
          {!tickets.length ? <EmptyState>There are no ISR tickets.</EmptyState> : null}
        </section>
      ) : null}
    </main>
  );
}

function ReviewButton({ label, onClick, tone = "primary", busy = false }: { label: string; onClick: () => void; tone?: "primary" | "danger"; busy?: boolean }) {
  return <button type="button" onClick={onClick} disabled={busy} className={"rounded-md px-3 py-2 text-sm font-semibold disabled:cursor-wait disabled:opacity-50 " + (tone === "danger" ? "border border-red-200 text-red-700 hover:bg-red-50" : "bg-dd-black text-white hover:bg-dd-red")}>{busy ? "Saving…" : label}</button>;
}
function EmptyState({ children }: { children: React.ReactNode }) {
  return <p className="rounded-xl border border-dashed border-neutral-300 bg-white p-5 text-sm text-neutral-500">{children}</p>;
}

