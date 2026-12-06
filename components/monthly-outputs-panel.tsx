"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { CalendarClock, Check, ChevronUp, Plus, Trash2, X } from "lucide-react";
import { GoogleCalendarConnection } from "@/components/google-calendar-connection";
import { GoogleCalendarWeek } from "@/components/google-calendar-week";

type Domain = "pillar" | "client" | "internal_ops";
type Status = "not_started" | "in_progress" | "completed" | "delayed" | "cancelled";
type Person = { id: string; name: string; accessRole: "admin" | "manager" | "consultant" };
type Alignment = {
  pillars: Array<{ id: string; name: string }>;
  portfolios: Array<{ id: string; name: string; pillarId: string }>;
  clients: Array<{ id: string; name: string }>;
  clientProjects: Array<{ id: string; name: string; clientId: string }>;
  internalFunctions: Array<{ id: string; name: string }>;
};
type Activity = { id: string; week: number; name: string; status: Status; assignedConsultantId: string | null; supportingConsultantIds: string[] };
type MonthlyOutput = {
  id: string; year: number; month: number; domain: Domain; portfolioId: string | null; clientProjectId: string | null;
  internalFunctionId: string | null; name: string; status: Status; supportingConsultantIds: string[]; activities: Activity[];
};
type FormState = { id?: string; name: string; domain: Domain; alignmentId: string; status: Status; supportingConsultantIds: string[] };

const statusOptions: Array<{ value: Status; label: string }> = [
  { value: "not_started", label: "Not started" }, { value: "in_progress", label: "In progress" },
  { value: "delayed", label: "Delayed" }, { value: "completed", label: "Completed" }, { value: "cancelled", label: "Cancelled" },
];

function eatPeriod() {
  const parts = new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Nairobi", year: "numeric", month: "2-digit" }).formatToParts(new Date());
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return { year: Number(values.year), month: Number(values.month) };
}

function monthLabel(year: number, month: number) {
  return new Date(Date.UTC(year, month - 1, 1)).toLocaleDateString("en", { month: "long", year: "numeric", timeZone: "UTC" });
}

function alignmentId(item: MonthlyOutput) {
  return item.portfolioId ?? item.clientProjectId ?? item.internalFunctionId ?? "";
}

function toError(result: any, fallback: string) {
  return result?.error || fallback;
}

export function MonthlyOutputsPanel({ consultantId, onOutputsChanged }: { consultantId: string; onOutputsChanged?: () => Promise<void> }) {
  const [alignment, setAlignment] = useState<Alignment | null>(null);
  const [people, setPeople] = useState<Person[]>([]);
  const [items, setItems] = useState<MonthlyOutput[]>([]);
  const [period, setPeriod] = useState(eatPeriod);
  const [view, setView] = useState<"month" | "history">("month");
  const [canEdit, setCanEdit] = useState(false);
  const [form, setForm] = useState<FormState | null>(null);
  const [activeWeek, setActiveWeek] = useState<Record<string, number>>({});
  const [openWeeklyOutputs, setOpenWeeklyOutputs] = useState<string[]>([]);
  const [activityDraft, setActivityDraft] = useState<{ outputId: string; activityId?: string; week: number; name: string; assignedConsultantId: string; supportingConsultantIds: string[] } | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async (year: number, month: number) => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch(`/api/monthly-outputs?year=${year}&month=${month}`, { cache: "no-store" });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(toError(result, "Monthly deliverables could not be loaded."));
      setItems(result.items ?? []);
      setCanEdit(Boolean(result.canEdit));
      setPeriod({ year: result.year, month: result.month });
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Monthly deliverables could not be loaded.");
    } finally { setLoading(false); }
  }, []);

  useEffect(() => {
    void load(period.year, period.month);
    Promise.all([
      fetch("/api/alignment", { cache: "no-store" }).then((response) => response.ok ? response.json() : Promise.reject()),
      fetch("/api/consultants/directory", { cache: "no-store" }).then((response) => response.ok ? response.json() : Promise.reject()),
    ]).then(([alignmentRows, directory]) => { setAlignment(alignmentRows); setPeople(directory); })
      .catch(() => setError("Alignment or consultant choices could not be loaded."));
  // The selected month changes only through the month/history controls.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [load]);

  const choices = useMemo(() => {
    if (!alignment || !form) return [];
    if (form.domain === "pillar") {
      const pillarNames = new Map(alignment.pillars.map((item) => [item.id, item.name]));
      return alignment.portfolios.map((item) => ({ id: item.id, label: `${pillarNames.get(item.pillarId) ?? "Strategic home"} · ${item.name}` }));
    }
    if (form.domain === "client") {
      const clientNames = new Map(alignment.clients.map((item) => [item.id, item.name]));
      return alignment.clientProjects.map((item) => ({ id: item.id, label: item.name === "General" ? clientNames.get(item.clientId) ?? item.name : `${clientNames.get(item.clientId) ?? "Client"} · ${item.name}` }));
    }
    return alignment.internalFunctions.map((item) => ({ id: item.id, label: item.name }));
  }, [alignment, form]);

  function selectPeriod(year: number, month: number) {
    setForm(null);
    setActivityDraft(null);
    void load(year, month);
  }

  function startHistory() {
    setView("history");
    const previous = new Date(Date.UTC(period.year, period.month - 2, 1));
    selectPeriod(previous.getUTCFullYear(), previous.getUTCMonth() + 1);
  }

  function startNew() {
    setError("");
    setForm({ name: "", domain: "pillar", alignmentId: "", status: "not_started", supportingConsultantIds: [] });
  }

  function toggleOutputSupport(id: string) {
    if (!form) return;
    setForm({ ...form, supportingConsultantIds: form.supportingConsultantIds.includes(id) ? form.supportingConsultantIds.filter((selected) => selected !== id) : [...form.supportingConsultantIds, id] });
  }

  function toggleActivitySupport(id: string) {
    if (!activityDraft) return;
    setActivityDraft({ ...activityDraft, supportingConsultantIds: activityDraft.supportingConsultantIds.includes(id) ? activityDraft.supportingConsultantIds.filter((selected) => selected !== id) : [...activityDraft.supportingConsultantIds, id] });
  }

  function startEdit(item: MonthlyOutput) {
    setError("");
    setForm({ id: item.id, name: item.name, domain: item.domain, alignmentId: alignmentId(item), status: item.status, supportingConsultantIds: item.supportingConsultantIds });
  }

  async function saveOutput(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!form || !form.alignmentId) { setError("Choose an alignment option for this deliverable."); return; }
    setSaving(true);
    setError("");
    const link = form.domain === "pillar" ? "portfolioId" : form.domain === "client" ? "clientProjectId" : "internalFunctionId";
    const body = { year: period.year, month: period.month, name: form.name, domain: form.domain, [link]: form.alignmentId, status: form.status, supportingConsultantIds: form.supportingConsultantIds };
    try {
      const response = await fetch(form.id ? `/api/monthly-outputs/${form.id}` : "/api/monthly-outputs", { method: form.id ? "PATCH" : "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(toError(result, "The monthly deliverable could not be saved."));
      setForm(null);
      await load(period.year, period.month);
      await onOutputsChanged?.();
    } catch (reason) { setError(reason instanceof Error ? reason.message : "The monthly deliverable could not be saved."); }
    finally { setSaving(false); }
  }

  async function deleteOutput(item: MonthlyOutput) {
    if (!window.confirm(`Delete “${item.name}” and its activities?`)) return;
    const response = await fetch(`/api/monthly-outputs/${item.id}`, { method: "DELETE" });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) { setError(toError(result, "The deliverable could not be deleted.")); return; }
    await load(period.year, period.month);
    await onOutputsChanged?.();
  }

  async function saveActivity(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!activityDraft) return;
    setSaving(true);
    setError("");
    try {
      const response = await fetch(activityDraft.activityId ? `/api/monthly-outputs/${activityDraft.outputId}/activities/${activityDraft.activityId}` : `/api/monthly-outputs/${activityDraft.outputId}/activities`, { method: activityDraft.activityId ? "PATCH" : "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ week: activeWeek[activityDraft.outputId] ?? activityDraft.week, name: activityDraft.name, assignedConsultantId: activityDraft.assignedConsultantId || null, supportingConsultantIds: activityDraft.supportingConsultantIds }) });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(toError(result, "The activity could not be saved."));
      setActivityDraft(null);
      await load(period.year, period.month);
      await onOutputsChanged?.();
    } catch (reason) { setError(reason instanceof Error ? reason.message : "The activity could not be saved."); }
    finally { setSaving(false); }
  }

  async function updateActivity(item: MonthlyOutput, activity: Activity, patch: Record<string, unknown>) {
    const response = await fetch(`/api/monthly-outputs/${item.id}/activities/${activity.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(patch) });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) { setError(toError(result, "The activity could not be updated.")); return; }
    await load(period.year, period.month);
    await onOutputsChanged?.();
  }

  async function deleteActivity(item: MonthlyOutput, activity: Activity) {
    const response = await fetch(`/api/monthly-outputs/${item.id}/activities/${activity.id}`, { method: "DELETE" });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) { setError(toError(result, "The activity could not be deleted.")); return; }
    await load(period.year, period.month);
    await onOutputsChanged?.();
  }

  return (
    <section className="rounded-xl border border-neutral-200 bg-white p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2"><CalendarClock className="size-5 text-dd-red" aria-hidden="true" /><h2 className="text-lg font-semibold">Monthly deliverables</h2></div>
          <p className="mt-1 text-sm text-neutral-500">Set this month’s deliverables, then open one to fill in its weekly outputs and activities.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <GoogleCalendarConnection />
          {view === "month" ? <button type="button" onClick={startHistory} className="rounded-md border border-neutral-300 px-3 py-2 text-sm font-medium">History</button> : <button type="button" onClick={() => { setView("month"); const current = eatPeriod(); selectPeriod(current.year, current.month); }} className="rounded-md border border-neutral-300 px-3 py-2 text-sm font-medium">Current month</button>}
          {view === "month" && canEdit ? <button type="button" onClick={startNew} className="inline-flex items-center gap-2 rounded-md bg-neutral-900 px-3 py-2 text-sm font-medium text-white"><Plus className="size-4" aria-hidden="true" /> Add monthly output</button> : null}
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg bg-neutral-50 px-3 py-2">
        <p className="font-medium">{monthLabel(period.year, period.month)} {view === "history" ? "· History" : ""}</p>
        {view === "history" ? <div className="flex gap-2"><select aria-label="History month" value={period.month} onChange={(event) => selectPeriod(period.year, Number(event.target.value))} className="rounded-md border border-neutral-300 bg-white px-2 py-1.5 text-sm">{Array.from({ length: 12 }, (_, index) => <option key={index + 1} value={index + 1}>{monthLabel(period.year, index + 1).split(" ")[0]}</option>)}</select><select aria-label="History year" value={period.year} onChange={(event) => selectPeriod(Number(event.target.value), period.month)} className="rounded-md border border-neutral-300 bg-white px-2 py-1.5 text-sm">{Array.from({ length: 6 }, (_, index) => period.year - index).map((year) => <option key={year}>{year}</option>)}</select></div> : !canEdit ? <span className="text-xs font-medium text-neutral-500">Closed for editing · East Africa time</span> : null}
      </div>

      {error ? <p role="alert" className="mt-3 rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-800">{error}</p> : null}
      {form ? <form onSubmit={(event) => void saveOutput(event)} className="mt-4 grid gap-3 rounded-lg border border-neutral-200 bg-neutral-50 p-4 sm:grid-cols-2">
        <label className="text-xs font-medium text-neutral-600 sm:col-span-2">Monthly output<input required minLength={2} maxLength={300} value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} className="mt-1 w-full rounded-md border border-neutral-300 bg-white px-3 py-2 text-sm" /></label>
        <label className="text-xs font-medium text-neutral-600">Work domain<select value={form.domain} onChange={(event) => setForm({ ...form, domain: event.target.value as Domain, alignmentId: "" })} className="mt-1 w-full rounded-md border border-neutral-300 bg-white px-3 py-2 text-sm"><option value="pillar">Strategic home</option><option value="client">Partner / client</option><option value="internal_ops">Internal function</option></select></label>
        <label className="text-xs font-medium text-neutral-600">Alignment<select required value={form.alignmentId} onChange={(event) => setForm({ ...form, alignmentId: event.target.value })} className="mt-1 w-full rounded-md border border-neutral-300 bg-white px-3 py-2 text-sm"><option value="">Choose an option</option>{choices.map((choice) => <option key={choice.id} value={choice.id}>{choice.label}</option>)}</select></label>
        {form.id ? <label className="text-xs font-medium text-neutral-600">Status<select value={form.status} onChange={(event) => setForm({ ...form, status: event.target.value as Status })} className="mt-1 w-full rounded-md border border-neutral-300 bg-white px-3 py-2 text-sm">{statusOptions.map((status) => <option key={status.value} value={status.value}>{status.label}</option>)}</select></label> : null}
        <fieldset className="sm:col-span-2"><legend className="text-xs font-medium text-neutral-600">Supporting individuals (also recorded as dependencies)</legend><div className="mt-2 flex flex-wrap gap-2">{people.filter((person) => person.id !== consultantId).map((person) => { const selected = form.supportingConsultantIds.includes(person.id); return <button key={person.id} type="button" aria-pressed={selected} onClick={() => toggleOutputSupport(person.id)} className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition ${selected ? "border-emerald-300 bg-emerald-50 text-emerald-800" : "border-neutral-300 bg-white text-neutral-700 hover:border-neutral-500"}`}>{selected ? <Check className="size-3.5" /> : <Plus className="size-3.5" />}{person.name}{selected ? <X className="ml-1 size-3.5" /> : null}</button>; })}{people.filter((person) => person.id !== consultantId).length === 0 ? <span className="text-xs text-neutral-500">No other consultant profiles are available.</span> : null}</div><p className="mt-1 text-xs font-normal text-neutral-500">Click again to remove someone from support.</p></fieldset>
        <div className="flex gap-2 sm:col-span-2"><button disabled={saving || !choices.length} className="rounded-md bg-neutral-900 px-3 py-2 text-sm font-semibold text-white disabled:opacity-50">{saving ? "Saving…" : "Save output"}</button><button type="button" onClick={() => setForm(null)} className="rounded-md border border-neutral-300 px-3 py-2 text-sm">Cancel</button></div>
      </form> : null}

      {loading ? <p className="py-8 text-center text-sm text-neutral-500">Loading monthly deliverables…</p> : !items.length ? <p className="mt-4 rounded-lg border border-dashed border-neutral-300 px-4 py-8 text-center text-sm text-neutral-500">No deliverables recorded for {monthLabel(period.year, period.month)}.</p> : <div className="mt-4 space-y-3">{items.map((item) => {
        const week = activeWeek[item.id] ?? 1;
        const activities = item.activities.filter((activity) => activity.week === week);
        const selectedAlignment = item.portfolioId ?? item.clientProjectId ?? item.internalFunctionId;
        const alignmentName = item.domain === "pillar" ? alignment?.portfolios.find((option) => option.id === selectedAlignment)?.name
          : item.domain === "client" ? alignment?.clientProjects.find((option) => option.id === selectedAlignment)?.name
            : alignment?.internalFunctions.find((option) => option.id === selectedAlignment)?.name;
        return <article key={item.id} className="overflow-hidden rounded-lg border border-neutral-200">
          <header className="flex flex-wrap items-start justify-between gap-3 p-4">
            <div><h3 className="font-semibold">{item.name}</h3><p className="mt-1 text-xs text-neutral-500">{alignmentName ?? item.domain.replaceAll("_", " ")} · {statusOptions.find((option) => option.value === item.status)?.label}</p></div>
            {view === "month" && canEdit ? <div className="flex gap-3"><button type="button" onClick={() => startEdit(item)} className="text-sm font-medium text-dd-red hover:underline">Edit</button><button type="button" onClick={() => void deleteOutput(item)} aria-label={`Delete ${item.name}`} className="text-neutral-500 hover:text-red-700"><Trash2 className="size-4" /></button></div> : null}
          </header>
          <details className="border-t border-neutral-200 bg-neutral-50" onToggle={(event) => setOpenWeeklyOutputs((current) => event.currentTarget.open ? [...new Set([...current, item.id])] : current.filter((id) => id !== item.id))}>
            <summary className="cursor-pointer px-4 py-3 text-sm font-medium text-neutral-700">Open weekly outputs · Weeks 1–4</summary>
            <div className="px-4 pb-4">
            <div className="flex flex-wrap gap-2" role="tablist" aria-label={`Weeks for ${item.name}`}>{[1, 2, 3, 4].map((number) => <button key={number} type="button" role="tab" aria-selected={week === number} onClick={() => setActiveWeek((current) => ({ ...current, [item.id]: number }))} className={`rounded-md px-3 py-1.5 text-sm font-medium ${week === number ? "bg-neutral-900 text-white" : "border border-neutral-300 bg-white"}`}>Week {number}</button>)}</div>
            <div className="mt-3 rounded-md bg-white p-3"><p className="text-sm font-semibold">{item.name} · Week {week}</p>
              {activities.length ? <ul className="mt-2 space-y-2">{activities.map((activity) => <li key={activity.id} className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-neutral-200 p-2"><span className="min-w-[180px] flex-1 text-sm">{activity.name}{activity.assignedConsultantId ? <span className="ml-2 text-xs text-neutral-500">· {people.find((person) => person.id === activity.assignedConsultantId)?.name ?? "Assigned"}</span> : null}{activity.supportingConsultantIds.length ? <span className="ml-2 text-xs text-neutral-500">· support: {activity.supportingConsultantIds.map((id) => people.find((person) => person.id === id)?.name ?? "Consultant").join(", ")}</span> : null}</span>{view === "month" && canEdit ? <span className="flex items-center gap-2"><select aria-label={`Status for ${activity.name}`} value={activity.status} onChange={(event) => void updateActivity(item, activity, { status: event.target.value })} className="rounded border border-neutral-300 bg-white px-2 py-1 text-xs">{statusOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select><button type="button" onClick={() => { setActiveWeek((current) => ({ ...current, [item.id]: activity.week })); setActivityDraft({ outputId: item.id, activityId: activity.id, week: activity.week, name: activity.name, assignedConsultantId: activity.assignedConsultantId ?? "", supportingConsultantIds: activity.supportingConsultantIds }); }} aria-label={`Edit activity ${activity.name}`} className="text-xs font-medium text-dd-red">Edit</button><button type="button" onClick={() => void deleteActivity(item, activity)} aria-label={`Delete activity ${activity.name}`} className="text-neutral-500 hover:text-red-700"><Trash2 className="size-3.5" /></button></span> : <span className="text-xs text-neutral-500">{statusOptions.find((option) => option.value === activity.status)?.label}</span>}</li>)}</ul> : <p className="mt-2 text-sm text-neutral-500">No activities added for this week yet.</p>}
              {view === "month" && canEdit ? <button type="button" onClick={() => setActivityDraft({ outputId: item.id, week, name: "", assignedConsultantId: "", supportingConsultantIds: [] })} className="mt-3 inline-flex items-center gap-1 text-sm font-medium text-dd-red"><Plus className="size-4" />Add activity</button> : null}
              {openWeeklyOutputs.includes(item.id) ? <GoogleCalendarWeek year={item.year} month={item.month} week={week} /> : null}
              {activityDraft?.outputId === item.id ? <form onSubmit={(event) => void saveActivity(event)} className="mt-3 grid gap-2 rounded-md border border-neutral-200 p-3 sm:grid-cols-2">
                <label className="text-xs font-medium sm:col-span-2">Activity<input required minLength={2} maxLength={300} value={activityDraft.name} onChange={(event) => setActivityDraft({ ...activityDraft, name: event.target.value })} className="mt-1 w-full rounded border border-neutral-300 px-3 py-2 text-sm" /></label>
                <label className="text-xs font-medium">Responsible person<select value={activityDraft.assignedConsultantId} onChange={(event) => setActivityDraft({ ...activityDraft, assignedConsultantId: event.target.value })} className="mt-1 w-full rounded border border-neutral-300 bg-white px-3 py-2 text-sm"><option value="">Me</option>{people.filter((person) => person.id !== consultantId).map((person) => <option key={person.id} value={person.id}>{person.name}</option>)}</select></label>
                <fieldset><legend className="text-xs font-medium">Supporting individuals</legend><div className="mt-1 flex max-h-28 flex-wrap gap-1.5 overflow-y-auto">{people.filter((person) => person.id !== consultantId).map((person) => { const selected = activityDraft.supportingConsultantIds.includes(person.id); return <button key={person.id} type="button" aria-pressed={selected} onClick={() => toggleActivitySupport(person.id)} className={`inline-flex items-center gap-1 rounded-full border px-2 py-1 text-[11px] font-medium ${selected ? "border-emerald-300 bg-emerald-50 text-emerald-800" : "border-neutral-300 bg-white text-neutral-700"}`}>{selected ? <Check className="size-3" /> : null}{person.name}{selected ? <X className="size-3" /> : null}</button>; })}</div></fieldset>
                <div className="flex gap-2 sm:col-span-2"><button disabled={saving} className="rounded bg-neutral-900 px-3 py-2 text-sm font-semibold text-white disabled:opacity-50">{saving ? "Saving…" : activityDraft.activityId ? "Save activity" : `Save Week ${week} activity`}</button><button type="button" onClick={() => setActivityDraft(null)} className="inline-flex items-center gap-1 rounded border border-neutral-300 px-3 py-2 text-sm"><ChevronUp className="size-3.5" />Cancel</button></div>
              </form> : null}
            </div>
            </div>
          </details>
        </article>;
      })}</div>}
    </section>
  );
}
