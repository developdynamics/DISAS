"use client";

import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from "react";

type NamedRow = { id: string; name: string };
type Pillar = NamedRow & { leadConsultantId: string | null };
type Portfolio = NamedRow & { pillarId: string };
type ClientProject = NamedRow & { clientId: string; leadConsultantId: string | null };
type AlignmentData = {
  pillars: Pillar[];
  portfolios: Portfolio[];
  clients: NamedRow[];
  clientProjects: ClientProject[];
  internalFunctions: Array<NamedRow & { leadConsultantId: string | null }>;
};

const emptyData: AlignmentData = { pillars: [], portfolios: [], clients: [], clientProjects: [], internalFunctions: [] };

export default function AlignmentManager() {
  const [data, setData] = useState<AlignmentData>(emptyData);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [pillarName, setPillarName] = useState("");
  const [portfolioName, setPortfolioName] = useState("");
  const [portfolioPillarId, setPortfolioPillarId] = useState("");
  const [clientName, setClientName] = useState("");
  const [projectName, setProjectName] = useState("");
  const [projectClientId, setProjectClientId] = useState("");
  const [functionName, setFunctionName] = useState("");

  const load = useCallback(async () => {
    setError("");
    try {
      const response = await fetch("/api/alignment", { cache: "no-store" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Could not load alignment records.");
      setData(result);
      setPortfolioPillarId((current) => current || result.pillars[0]?.id || "");
      setProjectClientId((current) => current || result.clients[0]?.id || "");
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Could not load alignment records.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  async function create(event: FormEvent<HTMLFormElement>, body: Record<string, string>, reset: () => void) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch("/api/alignment", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Could not save this alignment record.");
      reset();
      setMessage("Alignment record added.");
      await load();
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Could not save this alignment record.");
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <main className="px-4 py-6 text-sm text-neutral-500 lg:px-8">Loading alignment setup…</main>;

  return (
    <main className="space-y-5 px-4 py-6 lg:px-8">
      <header>
        <p className="text-sm font-medium text-neutral-500">Admin and manager setup</p>
        <h2 className="mt-1 text-2xl font-semibold tracking-tight">Alignment records</h2>
        <p className="mt-2 max-w-3xl text-sm text-neutral-600">Create the options consultants attach their outputs to. Add a pillar before its strategic homes, and add a client before its projects.</p>
      </header>

      {error ? <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">{error}</p> : null}
      {message ? <p role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">{message}</p> : null}

      <div className="grid gap-4 xl:grid-cols-2">
        <Section title="Strategic homes">
          <p className="mb-4 text-sm text-neutral-600">Create the pillar, then create one or more strategic homes under it.</p>
          <CreateForm label="Add pillar" value={pillarName} setValue={setPillarName} saving={saving} onSubmit={(event) => void create(event, { kind: "pillar", name: pillarName }, () => setPillarName(""))} />
          <div className="my-4 border-t border-neutral-200" />
          <form onSubmit={(event) => void create(event, { kind: "portfolio", name: portfolioName, pillarId: portfolioPillarId }, () => setPortfolioName(""))} className="space-y-3">
            <label className="block text-sm font-medium">Pillar<select required value={portfolioPillarId} onChange={(event) => setPortfolioPillarId(event.target.value)} disabled={!data.pillars.length} className="mt-1 w-full rounded-md border border-neutral-300 bg-white px-3 py-2"><option value="">{data.pillars.length ? "Choose a pillar" : "Create a pillar first"}</option>{data.pillars.map((row) => <option key={row.id} value={row.id}>{row.name}</option>)}</select></label>
            <CreateFields label="Strategic home name" value={portfolioName} setValue={setPortfolioName} />
            <SubmitButton disabled={saving || !data.pillars.length}>{saving ? "Saving…" : "Add strategic home"}</SubmitButton>
          </form>
          <RecordList rows={data.pillars.map((pillar) => ({ ...pillar, children: data.portfolios.filter((portfolio) => portfolio.pillarId === pillar.id) }))} empty="No pillars yet." />
        </Section>

        <Section title="Partner / client projects">
          <p className="mb-4 text-sm text-neutral-600">Create a client first, then attach projects to it.</p>
          <CreateForm label="Add client" value={clientName} setValue={setClientName} saving={saving} onSubmit={(event) => void create(event, { kind: "client", name: clientName }, () => setClientName(""))} />
          <div className="my-4 border-t border-neutral-200" />
          <form onSubmit={(event) => void create(event, { kind: "client_project", name: projectName, clientId: projectClientId }, () => setProjectName(""))} className="space-y-3">
            <label className="block text-sm font-medium">Client<select required value={projectClientId} onChange={(event) => setProjectClientId(event.target.value)} disabled={!data.clients.length} className="mt-1 w-full rounded-md border border-neutral-300 bg-white px-3 py-2"><option value="">{data.clients.length ? "Choose a client" : "Create a client first"}</option>{data.clients.map((row) => <option key={row.id} value={row.id}>{row.name}</option>)}</select></label>
            <CreateFields label="Project name" value={projectName} setValue={setProjectName} />
            <SubmitButton disabled={saving || !data.clients.length}>{saving ? "Saving…" : "Add client project"}</SubmitButton>
          </form>
          <RecordList rows={data.clients.map((client) => ({ ...client, children: data.clientProjects.filter((project) => project.clientId === client.id) }))} empty="No clients yet." />
        </Section>

        <Section title="Internal functions">
          <p className="mb-4 text-sm text-neutral-600">These are internal work areas, such as Finance, Communications, or Operations.</p>
          <CreateForm label="Function name" value={functionName} setValue={setFunctionName} saving={saving} buttonLabel="Add internal function" onSubmit={(event) => void create(event, { kind: "internal_function", name: functionName }, () => setFunctionName(""))} />
          <RecordList rows={data.internalFunctions.map((row) => ({ ...row, children: [] }))} empty="No internal functions yet." />
        </Section>
      </div>
    </main>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return <section className="rounded-xl border border-neutral-200 bg-white p-5"><h3 className="text-lg font-semibold">{title}</h3><div className="mt-3">{children}</div></section>;
}

function CreateFields({ label, value, setValue }: { label: string; value: string; setValue: (value: string) => void }) {
  return <label className="block text-sm font-medium">{label}<input required minLength={2} maxLength={200} value={value} onChange={(event) => setValue(event.target.value)} className="mt-1 w-full rounded-md border border-neutral-300 bg-white px-3 py-2" /></label>;
}

function CreateForm({ label, value, setValue, saving, buttonLabel, onSubmit }: { label: string; value: string; setValue: (value: string) => void; saving: boolean; buttonLabel?: string; onSubmit: (event: FormEvent<HTMLFormElement>) => void }) {
  return <form onSubmit={onSubmit} className="space-y-3"><CreateFields label={label} value={value} setValue={setValue} /><SubmitButton disabled={saving}>{saving ? "Saving…" : buttonLabel ?? label}</SubmitButton></form>;
}

function SubmitButton({ children, disabled }: { children: ReactNode; disabled: boolean }) {
  return <button type="submit" disabled={disabled} className="rounded-md bg-neutral-900 px-3 py-2 text-sm font-medium text-white hover:bg-dd-red disabled:cursor-not-allowed disabled:opacity-50">{children}</button>;
}

function RecordList({ rows, empty }: { rows: Array<NamedRow & { children: NamedRow[] }>; empty: string }) {
  return <div className="mt-5 border-t border-neutral-200 pt-4">{rows.length ? <ul className="space-y-3">{rows.map((row) => <li key={row.id} className="rounded-lg bg-neutral-50 p-3"><p className="text-sm font-semibold">{row.name}</p>{row.children.length ? <ul className="mt-2 space-y-1 border-l-2 border-neutral-200 pl-3">{row.children.map((child) => <li key={child.id} className="text-sm text-neutral-600">{child.name}</li>)}</ul> : null}</li>)}</ul> : <p className="text-sm text-neutral-500">{empty}</p>}</div>;
}
