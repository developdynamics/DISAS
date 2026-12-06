"use client";

import Image from "next/image";
import { useMemo, useState } from "react";
import { Check, Pencil, X } from "lucide-react";
import type { getDashboardData } from "@/lib/dashboard-data";

type Consultant = Awaited<ReturnType<typeof getDashboardData>>["consultants"][number];
type DirectoryChanges = { keyPortfolios: string[]; strongSeconds: string[]; commercialAmbitionUsd: number };

const statusStyles = {
  low_load: "bg-sky-100 text-sky-800",
  balanced: "bg-emerald-100 text-emerald-800",
  high_load: "bg-amber-100 text-amber-900",
  overwhelmed: "bg-red-100 text-red-800",
};

export function LynchpinDirectory({ consultants: initialConsultants }: { consultants: Consultant[] }) {
  const [consultants, setConsultants] = useState(initialConsultants);
  const [sortBy, setSortBy] = useState<"alphabetical" | "workload">("alphabetical");
  const ordered = useMemo(() => [...consultants].sort((a, b) => sortBy === "alphabetical"
    ? a.name.localeCompare(b.name, undefined, { sensitivity: "base" })
    : b.load.workloadScore - a.load.workloadScore || a.name.localeCompare(b.name)), [consultants, sortBy]);

  function saveLocally(id: string, changes: DirectoryChanges) {
    setConsultants((rows) => rows.map((row) => row.id === id ? { ...row, ...changes } : row));
  }

  return <main className="space-y-5 px-4 py-6 lg:px-8">
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div><p className="text-sm font-medium text-neutral-500">Consultant management</p><h2 className="mt-1 text-2xl font-semibold tracking-tight">Lynchpin profiles</h2></div>
      <label className="text-sm font-medium text-neutral-600">Sort by<select value={sortBy} onChange={(event) => setSortBy(event.target.value as typeof sortBy)} className="ml-2 rounded-md border border-neutral-300 bg-white px-3 py-2"><option value="alphabetical">Alphabetical A–Z</option><option value="workload">Workload</option></select></label>
    </div>
    <section className="grid gap-4 xl:grid-cols-2">
      {ordered.map((consultant) => <LynchpinCard key={consultant.id} consultant={consultant} onSaved={(changes) => saveLocally(consultant.id, changes)} />)}
    </section>
  </main>;
}

function LynchpinCard({ consultant, onSaved }: { consultant: Consultant; onSaved: (changes: DirectoryChanges) => void }) {
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [keyPortfolios, setKeyPortfolios] = useState("");
  const [strongSeconds, setStrongSeconds] = useState("");
  const [commercialAmbition, setCommercialAmbition] = useState("");

  function beginEdit() {
    setKeyPortfolios(consultant.keyPortfolios.join("\n"));
    setStrongSeconds(consultant.strongSeconds.join("\n"));
    setCommercialAmbition(String(consultant.commercialAmbitionUsd));
    setError("");
    setEditing(true);
  }

  function cancelEdit() {
    setEditing(false);
    setError("");
  }

  async function save() {
    const ambition = Number(commercialAmbition);
    if (!Number.isInteger(ambition) || ambition < 0) { setError("Enter a whole dollar amount of zero or more."); return; }
    const changes: DirectoryChanges = {
      keyPortfolios: keyPortfolios.split("\n").map((item) => item.trim()).filter(Boolean),
      strongSeconds: strongSeconds.split("\n").map((item) => item.trim()).filter(Boolean),
      commercialAmbitionUsd: ambition,
    };
    setSaving(true);
    setError("");
    try {
      const response = await fetch(`/api/consultants/${consultant.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(changes),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error ?? "These profile details could not be saved.");
      onSaved(changes);
      setEditing(false);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "These profile details could not be saved.");
    } finally {
      setSaving(false);
    }
  }

  return <article className="rounded-xl border border-neutral-200 bg-white p-5 transition hover:border-neutral-300 hover:shadow-sm">
    <div className="flex flex-wrap items-start justify-between gap-4 border-b border-neutral-200 pb-4">
      <div className="flex min-w-0 items-start gap-3">
        <span className="flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-full bg-neutral-900 text-sm font-bold text-white">{consultant.image ? <Image src={consultant.image} alt="" width={56} height={56} unoptimized className="size-full object-cover" /> : consultant.initials}</span>
        <div className="min-w-0"><h3 className="truncate text-lg font-semibold tracking-tight">{consultant.name}</h3><p className="text-sm text-neutral-500">{consultant.role}</p><p className="mt-1 text-sm font-medium text-dd-red">{consultant.primaryHome}</p></div>
      </div>
      <div className="flex items-center gap-2">
        <span className={`rounded-full px-2 py-1 text-xs font-medium ${statusStyles[consultant.load.workloadStatus]}`}>{consultant.load.workloadStatus.replaceAll("_", " ")}</span>
        {editing ? <><button type="button" onClick={() => void save()} disabled={saving} aria-label={`Save ${consultant.name}'s profile details`} title="Save" className="grid size-9 place-items-center rounded-full bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-50"><Check className="size-5" /></button><button type="button" onClick={cancelEdit} disabled={saving} aria-label="Cancel edits" title="Cancel" className="grid size-9 place-items-center rounded-full bg-red-600 text-white hover:bg-red-700 disabled:opacity-50"><X className="size-5" /></button></> : <button type="button" onClick={beginEdit} aria-label={`Edit ${consultant.name}'s profile details`} title="Edit profile details" className="grid size-9 place-items-center rounded-full border border-neutral-200 text-neutral-700 hover:bg-neutral-100"><Pencil className="size-4" /></button>}
      </div>
    </div>

    <p className="mt-4 text-sm leading-6 text-neutral-700">{consultant.corePurpose}</p>
    <div className="mt-5 grid gap-3 sm:grid-cols-3"><ProfileMetric label="Capacity" value={`${consultant.load.utilisation}%`} /><ProfileMetric label="Hours" value={`${consultant.allocatedHours}/${consultant.weeklyCapacityHours}`} /><ProfileMetric label="Workload score" value={consultant.load.workloadScore.toString()} /></div>

    <div className="mt-5 grid gap-4 sm:grid-cols-2">
      <EditableList title="Key portfolios" items={consultant.keyPortfolios} editing={editing} value={keyPortfolios} setValue={setKeyPortfolios} />
      <EditableList title="Strong seconds" items={consultant.strongSeconds} editing={editing} value={strongSeconds} setValue={setStrongSeconds} />
    </div>
    <div className="mt-5 grid gap-4 sm:grid-cols-2"><DecisionBlock title="Decide" value={consultant.decisionRights.decide} /><DecisionBlock title="Accountable" value={consultant.decisionRights.accountable} /></div>

    <div className="mt-4 flex flex-wrap items-center gap-2 text-sm font-semibold text-neutral-800"><label htmlFor={`ambition-${consultant.id}`}>Commercial ambition:</label>{editing ? <span className="inline-flex items-center gap-1">$<input id={`ambition-${consultant.id}`} type="number" min="0" step="1" value={commercialAmbition} onChange={(event) => setCommercialAmbition(event.target.value)} className="w-36 rounded-md border border-neutral-300 px-2 py-1" /></span> : new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(consultant.commercialAmbitionUsd)}</div>
    {error ? <p role="alert" className="mt-3 rounded-md bg-red-50 p-2 text-sm text-red-800">{error}</p> : null}

    <div className="mt-5"><p className="text-xs font-semibold uppercase tracking-wider text-neutral-500">Assigned work</p><div className="mt-2 flex flex-wrap gap-2">{consultant.load.assignedWorkstreams.map((workstream) => <span key={workstream.id} className="rounded-md bg-neutral-100 px-2 py-1 text-xs font-medium text-neutral-700">{workstream.name}</span>)}</div></div>
  </article>;
}

function EditableList({ title, items, editing, value, setValue }: { title: string; items: string[]; editing: boolean; value: string; setValue: (value: string) => void }) {
  return <div className="min-h-20 rounded-lg border border-neutral-200 bg-white p-3"><p className="text-xs font-semibold uppercase tracking-wider text-neutral-500">{title}</p>{editing ? <><textarea value={value} onChange={(event) => setValue(event.target.value)} rows={4} aria-label={title} placeholder="Add one item per line" className="mt-2 w-full resize-y rounded-md border border-neutral-300 p-2 text-sm" /><p className="mt-1 text-xs text-neutral-500">Enter one item per line.</p></> : items.length ? <ul className="mt-2 space-y-1.5 text-sm text-neutral-700">{items.map((item, index) => <li key={`${item}-${index}`}>{item}</li>)}</ul> : <p className="mt-2 text-sm text-neutral-400">None added</p>}</div>;
}

function ProfileMetric({ label, value }: { label: string; value: string }) {
  return <div className="rounded-lg border border-neutral-200 bg-neutral-50 p-3"><p className="text-lg font-semibold tracking-tight">{value}</p><p className="text-xs text-neutral-500">{label}</p></div>;
}

function DecisionBlock({ title, value }: { title: string; value: string }) {
  return <div className="rounded-lg border border-neutral-200 bg-neutral-50 p-3"><p className="text-xs font-semibold uppercase tracking-wider text-neutral-500">{title}</p><p className="mt-2 text-sm leading-6 text-neutral-700">{value}</p></div>;
}
