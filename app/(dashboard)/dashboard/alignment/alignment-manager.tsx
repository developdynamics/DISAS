"use client";

import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from "react";

type NamedRow = { id: string; name: string };
type Pillar = NamedRow & { leadConsultantId: string | null };
type Portfolio = NamedRow & { pillarId: string };
type ClientProject = NamedRow & { clientId: string; portfolioId: string | null; leadConsultantId: string | null };
type WorkItemOption = NamedRow & { category: string };
type AlignmentData = {
  pillars: Pillar[];
  portfolios: Portfolio[];
  clients: NamedRow[];
  clientProjects: ClientProject[];
  internalFunctions: Array<NamedRow & { leadConsultantId: string | null }>;
};

const emptyData: AlignmentData = { pillars: [], portfolios: [], clients: [], clientProjects: [], internalFunctions: [] };

export default function AlignmentManager({ isAdmin }: { isAdmin: boolean }) {
  const [data, setData] = useState<AlignmentData>(emptyData);
  const [workItems, setWorkItems] = useState<WorkItemOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [pillarName, setPillarName] = useState("");
  const [portfolioName, setPortfolioName] = useState("");
  const [portfolioPillarId, setPortfolioPillarId] = useState("");
  const [projectName, setProjectName] = useState("");
  const [projectClientId, setProjectClientId] = useState("");
  const [isNewClient, setIsNewClient] = useState(false);
  const [newClientName, setNewClientName] = useState("");
  const [projectPortfolioId, setProjectPortfolioId] = useState("");
  const [functionName, setFunctionName] = useState("");
  const [workItemName, setWorkItemName] = useState("");
  const [workItemCategory, setWorkItemCategory] = useState("General / Project-Specific");

  const load = useCallback(async () => {
    setError("");
    try {
      const [response, workItemResponse] = await Promise.all([
        fetch("/api/alignment", { cache: "no-store" }),
        fetch("/api/work-item-options", { cache: "no-store" }),
      ]);
      const [result, workItemResult] = await Promise.all([
        response.json().catch(() => null),
        workItemResponse.json().catch(() => null),
      ]);
      if (!response.ok) throw new Error(result?.error ?? "Could not load alignment records.");
      if (!workItemResponse.ok) throw new Error(workItemResult?.error ?? "Could not load work item choices.");
      if (!result || !workItemResult) throw new Error("The server returned an unreadable response. Refresh and try again.");
      setData(result);
      setWorkItems(workItemResult);
      setPortfolioPillarId((current) => current || result.pillars[0]?.id || "");
      setProjectClientId((current) => current || result.clients[0]?.id || "");
      setIsNewClient((current) => current || !result.clients.length);
      setProjectPortfolioId((current) => current || result.portfolios[0]?.id || "");
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Could not load alignment records.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  async function create(event: FormEvent<HTMLFormElement>, body: Record<string, string | null>, reset: () => void) {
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
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error ?? "Could not save this alignment record.");
      if (!result || typeof result !== "object") throw new Error("The server returned an unreadable response. Refresh and try again.");
      reset();
      setMessage("Alignment record added.");
      await load();
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Could not save this alignment record.");
    } finally {
      setSaving(false);
    }
  }

  async function deleteRecord(path: string, confirmation: string) {
    if (!window.confirm(confirmation)) return;
    setError("");
    setMessage("");
    try {
      const response = await fetch(path, { method: "DELETE" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Could not delete this record.");
      setMessage("Record deleted.");
      await load();
    } catch (deleteError) {
      setError(deleteError instanceof Error ? deleteError.message : "Could not delete this record.");
    }
  }

  async function createWorkItem(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch("/api/work-item-options", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ category: workItemCategory, name: workItemName }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Could not add this work item.");
      setWorkItemName("");
      setMessage("Work item added.");
      await load();
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Could not add this work item.");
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
        <details className="mt-2 max-w-3xl text-sm text-neutral-600"><summary className="w-fit cursor-pointer">About alignment setup</summary><p className="mt-2">Create the options consultants attach their outputs to. Add a pillar before its strategic homes, and add a client before its projects.</p></details>
      </header>

      {error ? <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">{error}</p> : null}
      {message ? <p role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">{message}</p> : null}

      <div className="grid gap-4 xl:grid-cols-2">
        <Section title="Strategic homes">
          <p className="mb-4 text-sm text-neutral-600">Create the pillar, then create one or more strategic homes under it.</p>
          {isAdmin ? <>
            <details className="mb-3 rounded-lg border border-neutral-200 px-3 py-2"><summary className="cursor-pointer text-sm font-medium">Add a pillar</summary><div className="pt-3"><CreateForm label="Pillar name" value={pillarName} setValue={setPillarName} saving={saving} onSubmit={(event) => void create(event, { kind: "pillar", name: pillarName }, () => setPillarName(""))} /></div></details>
            <details className="mb-3 rounded-lg border border-neutral-200 px-3 py-2"><summary className="cursor-pointer text-sm font-medium">Add a strategic home</summary><form onSubmit={(event) => void create(event, { kind: "portfolio", name: portfolioName, pillarId: portfolioPillarId }, () => setPortfolioName(""))} className="space-y-3 pt-3">
              <label className="block text-sm font-medium">Pillar<select required value={portfolioPillarId} onChange={(event) => setPortfolioPillarId(event.target.value)} disabled={!data.pillars.length} className="mt-1 w-full rounded-md border border-neutral-300 bg-white px-3 py-2"><option value="">{data.pillars.length ? "Choose a pillar" : "Create a pillar first"}</option>{data.pillars.map((row) => <option key={row.id} value={row.id}>{row.name}</option>)}</select></label>
              <CreateFields label="Strategic home name" value={portfolioName} setValue={setPortfolioName} />
              <SubmitButton disabled={saving || !data.pillars.length}>{saving ? "Saving…" : "Add strategic home"}</SubmitButton>
            </form></details>
          </> : <p className="mb-4 rounded-md bg-neutral-50 p-3 text-sm text-neutral-600">Only admins can add or remove alignment choices.</p>}
          <RecordList rows={data.pillars.map((pillar) => ({ ...pillar, children: data.portfolios.filter((portfolio) => portfolio.pillarId === pillar.id) }))} empty="No pillars yet." isAdmin={isAdmin} parentKind="pillar" childKind="portfolio" onDelete={deleteRecord} />
        </Section>

        <Section title="Partner / client projects">
          <p className="mb-4 text-sm text-neutral-600">Attach a project to an existing client or add a new client in the same form.</p>
          {isAdmin ? <>
            <details className="mb-3 rounded-lg border border-neutral-200 px-3 py-2"><summary className="cursor-pointer text-sm font-medium">Add a client project</summary><form onSubmit={(event) => void create(event, { kind: "client_project", name: projectName, ...(isNewClient ? { newClientName } : { clientId: projectClientId }), portfolioId: projectPortfolioId || null }, () => { setProjectName(""); setNewClientName(""); setProjectClientId(""); setIsNewClient(false); })} className="space-y-3 pt-3">
              <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
                {isNewClient ? <label className="block text-sm font-medium">New client name<input required minLength={2} maxLength={200} value={newClientName} onChange={(event) => setNewClientName(event.target.value)} className="mt-1 w-full rounded-md border border-emerald-300 bg-white px-3 py-2 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-100" /></label> : <label className="block text-sm font-medium">Client<select required value={projectClientId} onChange={(event) => setProjectClientId(event.target.value)} className="mt-1 w-full rounded-md border border-neutral-300 bg-white px-3 py-2">{data.clients.map((row) => <option key={row.id} value={row.id}>{row.name}</option>)}</select></label>}
                <button type="button" onClick={() => setIsNewClient((value) => !value)} disabled={!isNewClient && !data.clients.length} className={`rounded-md px-3 py-2 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-50 ${isNewClient ? "border border-neutral-300 bg-white text-neutral-700" : "bg-emerald-600 text-white hover:bg-emerald-700"}`}>{isNewClient ? "Use existing client" : "+ Add new client"}</button>
              </div>
              <CreateFields label="Project name" value={projectName} setValue={setProjectName} />
              <label className="block text-sm font-medium">Strategic home<select required value={projectPortfolioId} onChange={(event) => setProjectPortfolioId(event.target.value)} disabled={!data.portfolios.length} className="mt-1 w-full rounded-md border border-neutral-300 bg-white px-3 py-2"><option value="">{data.portfolios.length ? "Choose a strategic home" : "Create a strategic home first"}</option>{data.portfolios.map((row) => <option key={row.id} value={row.id}>{row.name}</option>)}</select></label>
              {!data.portfolios.length ? <p className="text-xs text-amber-800">Add a strategic home above before creating a client project.</p> : null}
              <SubmitButton disabled={saving || !data.portfolios.length || !projectPortfolioId || (!isNewClient && !projectClientId) || (isNewClient && !newClientName.trim())}>{saving ? "Saving…" : isNewClient ? "Add client and project" : "Add client project"}</SubmitButton>
            </form></details>
          </> : <p className="mb-4 rounded-md bg-neutral-50 p-3 text-sm text-neutral-600">Only admins can add or remove alignment choices.</p>}
          <RecordList rows={data.clients.map((client) => ({ ...client, children: data.clientProjects.filter((project) => project.clientId === client.id && project.name !== "General").map((project) => ({ ...project, name: `${project.name}${project.portfolioId ? ` · ${data.portfolios.find((home) => home.id === project.portfolioId)?.name ?? "Strategic home"}` : ""}` })) }))} empty="No clients yet." isAdmin={isAdmin} parentKind="client" childKind="client_project" onDelete={deleteRecord} />
        </Section>

        <Section title="Internal functions">
          <p className="mb-4 text-sm text-neutral-600">These are internal work areas, such as Finance, Communications, or Operations.</p>
          {isAdmin ? <CreateForm label="Function name" value={functionName} setValue={setFunctionName} saving={saving} buttonLabel="Add internal function" onSubmit={(event) => void create(event, { kind: "internal_function", name: functionName }, () => setFunctionName(""))} /> : <p className="mb-4 rounded-md bg-neutral-50 p-3 text-sm text-neutral-600">Only admins can add or remove alignment choices.</p>}
          <RecordList rows={data.internalFunctions.map((row) => ({ ...row, children: [] }))} empty="No internal functions yet." isAdmin={isAdmin} parentKind="internal_function" childKind="internal_function" onDelete={deleteRecord} />
        </Section>

        <Section title="Workstream / work item choices">
          <p className="mb-4 text-sm text-neutral-600">These choices appear in the output form on consultant profiles. Removing a choice does not change outputs already saved.</p>
          {isAdmin ? <form onSubmit={(event) => void createWorkItem(event)} className="grid gap-3 md:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)_auto] md:items-end">
            <label className="block text-sm font-medium">Category<input required minLength={2} maxLength={100} value={workItemCategory} onChange={(event) => setWorkItemCategory(event.target.value)} list="work-item-categories" className="mt-1 w-full rounded-md border border-neutral-300 bg-white px-3 py-2" /><datalist id="work-item-categories">{Array.from(new Set(workItems.map((item) => item.category))).map((category) => <option key={category} value={category} />)}</datalist></label>
            <label className="block text-sm font-medium">Work item<input required minLength={2} maxLength={300} value={workItemName} onChange={(event) => setWorkItemName(event.target.value)} className="mt-1 w-full rounded-md border border-neutral-300 bg-white px-3 py-2" /></label>
            <button type="submit" disabled={saving} className="rounded-md bg-neutral-900 px-3 py-2 text-sm font-medium text-white hover:bg-dd-red disabled:opacity-50">{saving ? "Saving…" : "Add choice"}</button>
          </form> : <p className="rounded-md bg-neutral-50 p-3 text-sm text-neutral-600">Only admins can add or remove these choices.</p>}
          <WorkItemList rows={workItems} isAdmin={isAdmin} onDelete={deleteRecord} />
        </Section>
      </div>
    </main>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return <details className="group rounded-xl border border-neutral-200 bg-white p-4"><summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-base font-semibold"><span>{title}</span><span className="text-xs font-medium text-neutral-500 group-open:hidden">Open</span><span className="hidden text-xs font-medium text-neutral-500 group-open:inline">Close</span></summary><div className="mt-3 border-t border-neutral-200 pt-3">{children}</div></details>;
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

function RecordList({ rows, empty, isAdmin, parentKind, childKind, onDelete }: { rows: Array<NamedRow & { children: NamedRow[] }>; empty: string; isAdmin: boolean; parentKind: string; childKind: string; onDelete: (path: string, confirmation: string) => Promise<void> }) {
  return <div className="mt-5 border-t border-neutral-200 pt-4">{rows.length ? <ul className="space-y-2">{rows.map((row) => <li key={row.id}><details className="rounded-lg border border-neutral-200 bg-neutral-50"><summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-3 py-3"><span className="text-sm font-semibold">{row.name}</span><span className="text-xs text-neutral-500">{row.children.length} linked</span></summary><div className="border-t border-neutral-200 px-3 py-2">{isAdmin ? <button type="button" onClick={() => void onDelete(`/api/alignment/${parentKind}/${row.id}`, `Delete “${row.name}”?`)} className="mb-2 text-xs font-medium text-red-700 hover:underline">Delete {parentKind.replaceAll("_", " ")}</button> : null}{row.children.length ? <ul className="space-y-1">{row.children.map((child) => <li key={child.id} className="flex items-center justify-between gap-3 border-t border-neutral-200 py-2 text-sm text-neutral-600"><span>{child.name}</span>{isAdmin ? <button type="button" onClick={() => void onDelete(`/api/alignment/${childKind}/${child.id}`, `Delete “${child.name}”?`)} className="text-xs font-medium text-red-700 hover:underline">Delete</button> : null}</li>)}</ul> : <p className="py-1 text-sm text-neutral-500">No linked records yet.</p>}</div></details></li>)}</ul> : <p className="text-sm text-neutral-500">{empty}</p>}</div>;
}

function WorkItemList({ rows, isAdmin, onDelete }: { rows: WorkItemOption[]; isAdmin: boolean; onDelete: (path: string, confirmation: string) => Promise<void> }) {
  const categories = Array.from(new Set(rows.map((item) => item.category)));
  return <div className="mt-5 grid gap-4 border-t border-neutral-200 pt-4 xl:grid-cols-2">{categories.map((category) => <section key={category} className="rounded-lg border border-neutral-200 bg-neutral-50 p-3"><h4 className="text-sm font-semibold">{category}</h4><ul className="mt-2 divide-y divide-neutral-200">{rows.filter((item) => item.category === category).map((item) => <li key={item.id} className="flex items-start justify-between gap-3 py-2 text-sm"><span>{item.name}</span>{isAdmin ? <button type="button" onClick={() => void onDelete(`/api/work-item-options/${item.id}`, `Remove “${item.name}” from the consultant choices? Existing outputs will keep their saved name.`)} className="shrink-0 text-xs font-medium text-red-700 hover:underline">Delete</button> : null}</li>)}</ul></section>)}</div>;
}
