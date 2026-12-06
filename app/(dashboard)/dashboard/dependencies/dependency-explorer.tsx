"use client";

import { useCallback, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { CSSProperties } from "react";
import { ChevronRight, RotateCcw, Users } from "lucide-react";
import Image from "next/image";
import type { getDashboardData } from "@/lib/dashboard-data";

const FROM_IS_PROVIDER = true;

// this is the dependency logic with the chain within it!!

type Dashboard = Awaited<ReturnType<typeof getDashboardData>>;
type Dep = Dashboard["dependencies"][number];
type Person = Dashboard["consultants"][number];
type Risk = "low" | "medium" | "high";

type Link = {
  person: Person;
  deps: Dep[];
  risk: Risk;
};

type ColumnItem = {
  person: Person;
  deps: Dep[];
  risk?: Risk;
};

type Column = {
  title: string;
  hint?: string;
  items: ColumnItem[];
  selectedId?: string;
  hiddenCircular: number;
};

type Edge = {
  id: string;
  d: string;
  sourceColumnIndex: number;
  itemIndex: number;
  risk: Risk;
  active: boolean;
};

const riskRank: Record<Risk, number> = { low: 1, medium: 2, high: 3 };

const riskDotClass: Record<Risk, string> = {
  low: "bg-emerald-500",
  medium: "bg-amber-500",
  high: "bg-red-500",
};

const riskTextClass: Record<Risk, string> = {
  low: "text-emerald-500",
  medium: "text-amber-500",
  high: "text-red-500",
};

const riskPillClass: Record<Risk, string> = {
  low: "bg-emerald-100 text-emerald-800",
  medium: "bg-amber-100 text-amber-900",
  high: "bg-red-100 text-red-800",
};

function pluralPeople(count: number, verb: "relies" | "rely" = "rely") {
  if (count === 0) return "No one relies on them";
  if (count === 1) return `1 person ${verb === "relies" ? "relies" : "relies"} on them`;
  return `${count} people rely on them`;
}

function firstName(name: string) {
  return name.split(" ")[0] ?? name;
}

function worstRisk(deps: Dep[]): Risk {
  return deps.reduce<Risk>((worst, dep) => (riskRank[dep.risk as Risk] > riskRank[worst] ? (dep.risk as Risk) : worst), "low");
}

function getOrCreateNested(map: Map<string, Map<string, Dep[]>>, id: string) {
  const existing = map.get(id);
  if (existing) return existing;
  const next = new Map<string, Dep[]>();
  map.set(id, next);
  return next;
}

function addPair(map: Map<string, Map<string, Dep[]>>, fromId: string, toId: string, dep: Dep) {
  const nested = getOrCreateNested(map, fromId);
  const deps = nested.get(toId) ?? [];
  deps.push(dep);
  nested.set(toId, deps);
}

function buildGraph(dashboard: Dashboard) {
  const people = new Map<string, Person>();

  dashboard.consultants.forEach((person) => people.set(person.id, person));
  dashboard.workstreams.forEach((workstream) => {
    if (workstream.owner) people.set(workstream.owner.id, workstream.owner as Person);
    workstream.supporting.forEach((person) => {
      if (person) people.set(person.id, person as Person);
    });
  });
  dashboard.dependencies.forEach((dep) => {
    if (dep.from) people.set(dep.from.id, dep.from as Person);
    if (dep.to) people.set(dep.to.id, dep.to as Person);
  });

  const downstream = new Map<string, Map<string, Dep[]>>();
  const upstream = new Map<string, Map<string, Dep[]>>();

  dashboard.dependencies.forEach((dep) => {
    const providerId = FROM_IS_PROVIDER ? dep.fromId : dep.toId;
    const dependentId = FROM_IS_PROVIDER ? dep.toId : dep.fromId;
    addPair(downstream, providerId, dependentId, dep);
    addPair(upstream, dependentId, providerId, dep);
  });

  function linksFrom(map: Map<string, Map<string, Dep[]>>, id: string) {
    const nested = map.get(id);
    if (!nested) return [];

    return Array.from(nested.entries())
      .map<Link | null>(([personId, deps]) => {
        const person = people.get(personId);
        if (!person) return null;
        return { person, deps, risk: worstRisk(deps) };
      })
      .filter((link): link is Link => Boolean(link))
      .sort((a, b) => riskRank[b.risk] - riskRank[a.risk] || a.person.name.localeCompare(b.person.name));
  }

  const ranked = Array.from(people.values()).sort((a, b) => {
    const bDependents = linksFrom(downstream, b.id).length;
    const aDependents = linksFrom(downstream, a.id).length;
    return bDependents - aDependents || a.name.localeCompare(b.name);
  });

  return {
    people,
    ranked,
    dependentsOf: (id: string) => linksFrom(downstream, id),
    providersOf: (id: string) => linksFrom(upstream, id),
  };
}

export function DependencyExplorer({ dashboard }: { dashboard: Dashboard }) {
  const graph = useMemo(() => buildGraph(dashboard), [dashboard]);
  const [path, setPath] = useState<string[]>(() => (graph.ranked[0] ? [graph.ranked[0].id] : []));
  const [animationFrom, setAnimationFrom] = useState(-1);
  const [edges, setEdges] = useState<Edge[]>([]);
  const innerRef = useRef<HTMLDivElement>(null);
  const nodeRefs = useRef(new Map<string, HTMLButtonElement>());

  const focus = path.length ? graph.people.get(path[path.length - 1]) : undefined;

  const setNodeRef = useCallback((key: string, node: HTMLButtonElement | null) => {
    if (node) {
      nodeRefs.current.set(key, node);
    } else {
      nodeRefs.current.delete(key);
    }
  }, []);

  const columns = useMemo<Column[]>(() => {
    const everyone: Column = {
      title: "Everyone",
      hint: "Pick a person to see who relies on them",
      items: graph.ranked.map((person) => ({ person, deps: [] })),
      selectedId: path[0],
      hiddenCircular: 0,
    };

    const nextColumns = path.map<Column>((personId, index) => {
      const person = graph.people.get(personId);
      const links = graph.dependentsOf(personId);
      const previousIds = new Set(path.slice(0, index + 1));
      const visible = links.filter((link) => !previousIds.has(link.person.id));
      const hiddenCircular = links.length - visible.length;

      return {
        title: person ? `Rely on ${person.name}` : "Rely on selected person",
        hint: visible.length ? `${visible.length} ${visible.length === 1 ? "person" : "people"}` : undefined,
        items: visible.map((link) => ({ person: link.person, deps: link.deps, risk: link.risk })),
        selectedId: path[index + 1],
        hiddenCircular,
      };
    });

    return [everyone, ...nextColumns];
  }, [graph, path]);

  const select = useCallback((columnIndex: number, id: string) => {
    setAnimationFrom(columnIndex);
    setPath((current) => {
      if (current[columnIndex] === id) return current.slice(0, columnIndex);
      return [...current.slice(0, columnIndex), id];
    });
  }, []);

  const selectBreadcrumb = useCallback((index: number) => {
    setAnimationFrom(index);
    setPath((currentPath) => currentPath.slice(0, index + 1));
  }, []);

  const selectRoot = useCallback((id: string) => {
    setAnimationFrom(-1);
    setPath([id]);
  }, []);

  useLayoutEffect(() => {
    const inner = innerRef.current;
    if (!inner) return;

    function measure() {
      if (!innerRef.current) return;
      const innerRect = innerRef.current.getBoundingClientRect();
      const nextEdges: Edge[] = [];

      path.forEach((personId, index) => {
        const source = nodeRefs.current.get(`${index}:${personId}`);
        const nextColumn = columns[index + 1];
        if (!source || !nextColumn) return;

        const sourceRect = source.getBoundingClientRect();
        const x1 = sourceRect.right - innerRect.left;
        const y1 = sourceRect.top + sourceRect.height / 2 - innerRect.top;

        nextColumn.items.forEach((item, itemIndex) => {
          const target = nodeRefs.current.get(`${index + 1}:${item.person.id}`);
          if (!target || !item.risk) return;
          const targetRect = target.getBoundingClientRect();
          const x2 = targetRect.left - innerRect.left;
          const y2 = targetRect.top + targetRect.height / 2 - innerRect.top;
          const dx = Math.max(40, (x2 - x1) / 2);
          nextEdges.push({
            id: `${index}:${personId}:${item.person.id}`,
            d: `M ${x1} ${y1} C ${x1 + dx} ${y1}, ${x2 - dx} ${y2}, ${x2} ${y2}`,
            sourceColumnIndex: index,
            itemIndex,
            risk: item.risk,
            active: path[index + 1] === item.person.id,
          });
        });
      });

      setEdges(nextEdges);
    }

    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(inner);
    window.addEventListener("resize", measure);

    return () => {
      observer.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [columns, path]);

  const reset = () => {
    setAnimationFrom(-1);
    setPath(graph.ranked[0] ? [graph.ranked[0].id] : []);
  };

  return (
    <section className="grid gap-4 xl:grid-cols-[1fr_380px]">
      <div className="min-w-0 rounded-xl border border-neutral-200 bg-white">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-neutral-200 px-5 py-3">
          <Breadcrumb path={path} graph={graph} selectBreadcrumb={selectBreadcrumb} />
          <div className="flex items-center gap-4">
            <RiskLegend />
            <button
              type="button"
              onClick={reset}
              className="inline-flex items-center gap-1.5 rounded-md border border-neutral-200 px-2.5 py-1.5 text-xs font-medium text-neutral-700 transition hover:bg-neutral-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-dd-red"
            >
              <RotateCcw className="size-3.5" aria-hidden="true" />
              Reset
            </button>
          </div>
        </div>

        <div className="overflow-x-auto bg-[radial-gradient(circle,#e5e5e5_1px,transparent_1px)] [background-size:20px_20px] dark:bg-none">
          <div ref={innerRef} className="relative flex min-w-max items-start gap-20 px-6 py-6">
            <svg className="pointer-events-none absolute inset-0 h-full w-full overflow-visible" aria-hidden="true">
              {edges.map((edge) => {
                const entering = edge.sourceColumnIndex >= animationFrom;

                return (
                  <g key={edge.id} className={riskTextClass[edge.risk]}>
                    <path
                      d={edge.d}
                      pathLength={1}
                      className={`dependency-thread ${entering ? "dependency-thread-enter" : ""}`}
                      style={{ "--edge-index": edge.itemIndex } as CSSProperties}
                      fill="none"
                      stroke="currentColor"
                      strokeLinecap="round"
                      strokeWidth={edge.active ? 2.5 : 1.5}
                      opacity={edge.active ? 1 : 0.35}
                    />
                  </g>
                );
              })}
            </svg>

            {columns.map((column, columnIndex) => (
              <DependencyColumn
                key={`${columnIndex}:${column.title}`}
                column={column}
                columnIndex={columnIndex}
                graph={graph}
                selectedId={column.selectedId}
                setNodeRef={setNodeRef}
                select={select}
              />
            ))}
          </div>
        </div>
      </div>

      <DependencySidePanel dashboard={dashboard} graph={graph} focus={focus} selectRoot={selectRoot} />
    </section>
  );
}

function Breadcrumb({
  path,
  graph,
  selectBreadcrumb,
}: {
  path: string[];
  graph: ReturnType<typeof buildGraph>;
  selectBreadcrumb: (index: number) => void;
}) {
  if (!path.length) {
    return (
      <nav aria-label="Selected chain" className="text-sm text-neutral-500">
        Nothing selected
      </nav>
    );
  }

  return (
    <nav aria-label="Selected chain" className="flex flex-wrap items-center gap-1 text-sm">
      {path.map((id, index) => {
        const person = graph.people.get(id);
        const current = index === path.length - 1;
        return (
          <span key={id} className="inline-flex items-center gap-1">
            {index > 0 ? <ChevronRight className="size-4 text-neutral-300" aria-hidden="true" /> : null}
            <button
              type="button"
              onClick={() => selectBreadcrumb(index)}
              className={`rounded-md px-2 py-1 transition hover:bg-neutral-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-dd-red ${
                current ? "font-semibold text-neutral-900" : "text-neutral-500"
              }`}
            >
              {person?.name ?? "Unknown"}
            </button>
          </span>
        );
      })}
    </nav>
  );
}

function RiskLegend() {
  return (
    <div className="hidden items-center gap-3 sm:flex">
      {(["low", "medium", "high"] as Risk[]).map((risk) => (
        <span key={risk} className="inline-flex items-center gap-1.5 text-xs text-neutral-500">
          <span className={`size-2 rounded-full ${riskDotClass[risk]}`} />
          {risk}
        </span>
      ))}
    </div>
  );
}

function DependencyColumn({
  column,
  columnIndex,
  graph,
  selectedId,
  setNodeRef,
  select,
}: {
  column: Column;
  columnIndex: number;
  graph: ReturnType<typeof buildGraph>;
  selectedId?: string;
  setNodeRef: (key: string, node: HTMLButtonElement | null) => void;
  select: (columnIndex: number, id: string) => void;
}) {
  const hasSelection = Boolean(selectedId);

  return (
    <div className="relative z-10 w-60 shrink-0">
      <div className="mb-3 px-1">
        <h3 className="text-sm font-semibold text-neutral-900">{column.title}</h3>
        {column.hint ? <p className="text-xs text-neutral-500">{column.hint}</p> : null}
      </div>

      {column.items.length ? (
        <ul className="space-y-2.5">
          {column.items.map((item) => {
            const selected = selectedId === item.person.id;
            const dependentCount = graph.dependentsOf(item.person.id).length;
            return (
              <li key={item.person.id}>
                <button
                  ref={(node) => setNodeRef(`${columnIndex}:${item.person.id}`, node)}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => select(columnIndex, item.person.id)}
                  className={`flex w-full items-center gap-3 rounded-xl border p-2.5 text-left transition-all focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-dd-red ${
                    selected
                      ? "border-neutral-900 bg-neutral-900 text-white shadow-lg"
                      : `border-neutral-200 bg-white hover:border-neutral-400 ${hasSelection ? "opacity-80 hover:opacity-100" : ""}`
                  }`}
                >
                  <span className="relative shrink-0">
                    <span
                      className={`flex size-10 items-center justify-center overflow-hidden rounded-full text-sm font-bold ${
                        selected ? "bg-dd-red text-white" : "bg-neutral-100 text-neutral-800"
                      }`}
                    >
                      {item.person.image ? <Image src={item.person.image} alt="" width={40} height={40} unoptimized className="size-full object-cover" /> : item.person.initials}
                    </span>
                    {item.risk ? (
                      <span
                        className={`absolute -right-1 -top-1 size-3 rounded-full border-2 ${
                          selected ? "border-neutral-900" : "border-white dark:border-[var(--panel)]"
                        } ${
                          riskDotClass[item.risk]
                        }`}
                        title={`${item.risk} risk`}
                      />
                    ) : null}
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-semibold">{item.person.name}</span>
                    <span className={`mt-1 flex items-center gap-1 text-xs ${selected ? "text-neutral-300" : "text-neutral-500"}`}>
                      <Users className="size-3" aria-hidden="true" />
                      <span className="truncate">{pluralPeople(dependentCount)}</span>
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      ) : columnIndex > 0 ? (
        <div className="rounded-xl border border-dashed border-neutral-300 bg-white/70 p-4 text-sm text-neutral-500">
          {column.hiddenCircular
            ? "Everyone who relies on this person is already in the chain above."
            : "Nobody relies on this person. This is the end of the chain."}
        </div>
      ) : null}

      {column.items.length && column.hiddenCircular ? (
        <p className="mt-3 px-1 text-xs text-neutral-500">
          {column.hiddenCircular} already in the chain, so hidden.
        </p>
      ) : null}
    </div>
  );
}

function DependencySidePanel({
  dashboard,
  graph,
  focus,
  selectRoot,
}: {
  dashboard: Dashboard;
  graph: ReturnType<typeof buildGraph>;
  focus?: Person;
  selectRoot: (id: string) => void;
}) {
  if (!focus) {
    return (
      <aside className="h-fit rounded-xl border border-neutral-200 bg-white p-5 xl:sticky xl:top-6">
        <p className="text-sm leading-6 text-neutral-600">Select a person on the map to see their dependencies.</p>
      </aside>
    );
  }

  const dependents = graph.dependentsOf(focus.id);
  const providers = graph.providersOf(focus.id);
  const owned = dashboard.workstreams.filter((workstream) => workstream.owner?.id === focus.id);
  const dependentDeps = dependents.flatMap((link) => link.deps.map((dep) => ({ dep, person: link.person, risk: link.risk })));

  return (
    <aside className="h-fit rounded-xl border border-neutral-200 bg-white p-5 xl:sticky xl:top-6">
      <div className="flex items-start gap-3">
        <span className="flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-full bg-dd-red text-lg font-bold text-white">{focus.image ? <Image src={focus.image} alt="" width={56} height={56} unoptimized className="size-full object-cover" /> : focus.initials}</span>
        <div className="min-w-0">
          <h3 className="truncate text-lg font-semibold tracking-tight">{focus.name}</h3>
          <p className="mt-1 text-sm leading-5 text-neutral-500">
            {dependents.length} {dependents.length === 1 ? "person relies" : "people rely"} on them, and they rely on {providers.length}
          </p>
        </div>
      </div>

      {owned.length ? (
        <section className="mt-5">
          <h4 className="text-sm font-semibold">Owns</h4>
          <div className="mt-2 flex flex-wrap gap-2">
            {owned.map((workstream) => (
              <span key={workstream.id} className="rounded-md bg-neutral-100 px-2 py-1 text-xs font-medium text-neutral-700">
                {workstream.name}
              </span>
            ))}
          </div>
        </section>
      ) : null}

      <section className="mt-5">
        <h4 className="text-sm font-semibold">Relying on {firstName(focus.name)}</h4>
        <div className="mt-3 space-y-2">
          {dependentDeps.length ? (
            dependentDeps.map(({ dep, person, risk }) => (
              <article key={`${dep.fromId}-${dep.toId}-${dep.workstreamId}-${person.id}`} className="rounded-lg border border-neutral-200 p-3">
                <div className="flex items-center justify-between gap-3">
                  <p className="truncate text-sm font-semibold">{person.name}</p>
                  <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${riskPillClass[risk]}`}>{risk}</span>
                </div>
                <p className="mt-1 text-xs font-medium text-neutral-500">{dep.workstream?.name ?? "Unassigned workstream"}</p>
                <p className="mt-1 text-sm leading-6 text-neutral-600">{dep.dependency}</p>
              </article>
            ))
          ) : (
            <p className="text-sm text-neutral-500">Nobody yet.</p>
          )}
        </div>
      </section>

      <section className="mt-5">
        <h4 className="text-sm font-semibold">{firstName(focus.name)} relies on</h4>
        <div className="mt-3 flex flex-wrap gap-2">
          {providers.length ? (
            providers.map((link) => (
              <button
                key={link.person.id}
                type="button"
                onClick={() => selectRoot(link.person.id)}
                className="inline-flex items-center gap-2 rounded-full border border-neutral-200 py-1 pl-1 pr-3 text-xs font-medium transition hover:border-neutral-400 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-dd-red"
              >
                <span className="flex size-6 items-center justify-center overflow-hidden rounded-full bg-neutral-900 text-[10px] font-bold text-white">
                  {link.person.image ? <Image src={link.person.image} alt="" width={24} height={24} unoptimized className="size-full object-cover" /> : link.person.initials}
                </span>
                {link.person.name}
                <span className={`size-2 rounded-full ${riskDotClass[link.risk]}`} title={`${link.risk} risk`} />
              </button>
            ))
          ) : (
            <p className="text-sm text-neutral-500">Nobody. They work independently.</p>
          )}
        </div>
      </section>
    </aside>
  );
}
