"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { ChangeEvent, KeyboardEvent } from "react";
import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import {
  AlertTriangle,
  BriefcaseBusiness,
  CalendarDays,
  Check,
  ChevronRight,
  Gauge,
  History,
  Laptop,
  Pencil,
  Plus,
  Save,
  UserRound,
  Video,
  X,
} from "lucide-react";
import { BrandLogo } from "@/components/brand-logo";
import { consultants } from "@/lib/consultants";
import { LYNCHPIN_PROFILE_STORAGE_KEY, writeStoredLynchpinProfile } from "@/lib/lynchpin-profile-storage";

type WorkspaceView = "dashboard" | "profile";
type ProfileTab = "overview" | "skills" | "outputs" | "history";
type SheetType = "leave" | "isr";
type PersonStatus = "Active" | "On leave";
type OutputStatus = "Delayed" | "In progress" | "Not started" | "On track" | "Completed";
type OutputDomain = "Pillar" | "Client" | "Internal Ops";
type IsrCategory = "Pillar I" | "Pillar II" | "Pillar III" | "Admin" | "Comms" | "Finance" | "Institutional Stewardship";
type IsrStatus = "Open" | "In progress" | "Resolved";

type Skill = {
  id: string;
  name: string;
  level: number;
};

type Person = {
  name: string;
  initials: string;
  photoUrl?: string;
  title: string;
  pillar: string;
  capacity: number;
  status: PersonStatus;
  email: string;
  joined: string;
  bio: string;
  expertise: string[];
  skills: Skill[];
};

type Activity = {
  id: string;
  name: string;
  done: boolean;
};

type Output = {
  id: string;
  name: string;
  domain: OutputDomain;
  status: OutputStatus;
  deadline: string;
  activities: Activity[];
};

type WeekItem = {
  title: string;
  start?: string;
  end?: string;
  location?: string;
  provider?: string;
  url?: string;
  due?: boolean;
  allDay?: boolean;
};

type WeekDay = {
  day: string;
  date: string;
  full: string;
  today?: boolean;
  items: WeekItem[];
};

type AssignedTicket = {
  id: string;
  requestor: string;
  requestorInitials: string;
  category: IsrCategory;
  assignee: string;
  assigneeInitials: string;
  subject: string;
  detail: string;
  status: IsrStatus;
  opened: string;
};

const isrCategories: IsrCategory[] = ["Pillar I", "Pillar II", "Pillar III", "Admin", "Comms", "Finance", "Institutional Stewardship"];

const seedPerson: Person = {
  name: "Zaki James Mng'onda",
  initials: "ZJ",
  title: "Digital Product Management & Data Systems",
  pillar: "Cross-Pillar - Product/Data",
  capacity: 40,
  status: "Active",
  email: "zaki.james@dd.africa",
  joined: "March 2024",
  bio:
    "Zaki builds product and data systems that turn complex institutional movement into visible, usable and actionable intelligence for DD's teams.",
  expertise: ["Digital product", "Data systems", "Portfolio dashboards", "Product analytics"],
  skills: [
    { id: "requirements-clarity", name: "Requirements clarity", level: 5 },
    { id: "data-integrity", name: "Data integrity", level: 5 },
    { id: "system-usability", name: "System usability", level: 4 },
    { id: "portfolio-dashboards", name: "Portfolio dashboards", level: 4 },
    { id: "product-analytics", name: "Product analytics", level: 3 },
  ],
};

const seedOutputs: Output[] = [
  {
    id: "portfolio-dashboard",
    name: "Portfolio dashboard rollout",
    domain: "Client",
    status: "Delayed",
    deadline: "Sept 26",
    activities: [
      { id: "dashboard-ia", name: "Lock dashboard information architecture", done: true },
      { id: "data-model", name: "Validate portfolio data model", done: true },
      { id: "dependency-view", name: "Finalise dependency view", done: false },
      { id: "qa-pass", name: "Run usability QA pass", done: false },
      { id: "handover", name: "Prepare rollout handover", done: false },
    ],
  },
  {
    id: "disas-requirements",
    name: "DISAS requirements tracker",
    domain: "Pillar",
    status: "In progress",
    deadline: "Sept 30",
    activities: [
      { id: "requirements-map", name: "Map current requirements", done: true },
      { id: "user-stories", name: "Write user stories", done: false },
      { id: "priority-review", name: "Review priority sequence", done: false },
    ],
  },
  {
    id: "imm-workshop",
    name: "IMM pilot workshop",
    domain: "Client",
    status: "In progress",
    deadline: "Oct 3",
    activities: [
      { id: "workshop-flow", name: "Shape workshop flow", done: true },
      { id: "prototype-clickthrough", name: "Prepare prototype clickthrough", done: true },
      { id: "participant-list", name: "Confirm participant list", done: false },
      { id: "feedback-loop", name: "Set feedback capture loop", done: false },
    ],
  },
  {
    id: "product-analytics",
    name: "Product analytics baseline",
    domain: "Pillar",
    status: "Not started",
    deadline: "Oct 9",
    activities: [
      { id: "analytics-events", name: "Define analytics events", done: false },
      { id: "baseline-metrics", name: "Publish baseline metrics", done: false },
    ],
  },
  {
    id: "data-quality",
    name: "Data quality review",
    domain: "Client",
    status: "On track",
    deadline: "Oct 14",
    activities: [{ id: "validate-records", name: "Validate imported records", done: true }],
  },
  {
    id: "systems-maintenance",
    name: "DISAS systems maintenance",
    domain: "Internal Ops",
    status: "On track",
    deadline: "Recurring",
    activities: [
      { id: "triage-issues", name: "Triage product issues", done: true },
      { id: "ship-fixes", name: "Ship priority fixes", done: false },
    ],
  },
];

const weekDays: WeekDay[] = [
  {
    day: "Mon",
    date: "12",
    full: "Monday 12 Oct",
    items: [
      { title: "Home", allDay: true, location: "Home" },
      { title: "DD RETREAT 2026", start: "08:00", end: "16:30", location: "25 Dik Dik Gardens" },
      { title: "DD's Culture, Processes & Practices Bi-Weekly's In-Person", start: "09:30", end: "11:00", location: "25 Dik Dik Gardens" },
      { title: "Reminder to fill in the Daily Plan", due: true },
    ],
  },
  {
    day: "Tue",
    date: "13",
    full: "Tuesday 13 Oct",
    items: [
      { title: "Office", allDay: true, location: "Office" },
      { title: "DD RETREAT 2026 | DAY 2", start: "08:00", end: "16:30", location: "25 Dik Dik Gardens" },
    ],
  },
  {
    day: "Wed",
    date: "14",
    full: "Wednesday 14 Oct",
    today: true,
    items: [
      { title: "Home", allDay: true, location: "Home" },
      { title: "DD RETREAT 2026 | DAY 3", start: "08:00", end: "16:30", location: "25 Dik Dik Gardens" },
    ],
  },
  {
    day: "Thu",
    date: "15",
    full: "Thursday 15 Oct",
    items: [
      { title: "Comms Weekly Touchbase", start: "09:00", end: "09:50", provider: "Google Meet", url: "https://meet.google.com/dis-comms-touch" },
      { title: "DISAS Product/Data Sync", start: "11:00", end: "11:45", provider: "Google Meet", url: "https://meet.google.com/dis-product-sync" },
      { title: "DD Dashboard Dependency Review", start: "14:00", end: "14:30", provider: "Google Meet", url: "https://meet.google.com/dis-dep-review" },
      { title: "People & Performance Check-in", start: "15:30", end: "16:00", provider: "Google Meet", url: "https://meet.google.com/dis-people-check" },
    ],
  },
  {
    day: "Fri",
    date: "16",
    full: "Friday 16 Oct",
    items: [
      { title: "Focus Friday | Meeting-Free Day", start: "07:00", end: "19:00" },
      { title: "Reminder to fill in the Daily Plan", start: "17:00", end: "17:50" },
    ],
  },
  {
    day: "Sat",
    date: "17",
    full: "Saturday 17 Oct",
    items: [],
  },
  {
    day: "Sun",
    date: "18",
    full: "Sunday 18 Oct",
    items: [],
  },
];

const assignedTickets: AssignedTicket[] = [
  {
    id: "isr-phelsia-sync",
    requestor: "Phelsia Achieng",
    requestorInitials: "PA",
    category: "Pillar I",
    assignee: "Zaki James Mng'onda",
    assigneeInitials: "ZJ",
    subject: "Policy tracker sync is failing",
    detail: "Airtable updates are not landing in the dashboard view.",
    status: "Open",
    opened: "Today",
  },
  {
    id: "isr-nyawira-dashboard",
    requestor: "Nyawira Wachira",
    requestorInitials: "NW",
    category: "Comms",
    assignee: "Zaki James Mng'onda",
    assigneeInitials: "ZJ",
    subject: "Client deck data extract",
    detail: "Needs a clean CSV from the portfolio dashboard for Thursday's comms review.",
    status: "In progress",
    opened: "Yesterday",
  },
  {
    id: "isr-wanjiru-access",
    requestor: "Wanjiru Gitua",
    requestorInitials: "WG",
    category: "Admin",
    assignee: "Zaki James Mng'onda",
    assigneeInitials: "ZJ",
    subject: "Knowledge base permissions",
    detail: "New evidence folders need role-based access before the retreat closeout.",
    status: "Open",
    opened: "2 days ago",
  },
];

const profileTabs: Array<{ id: ProfileTab; label: string; icon: LucideIcon }> = [
  { id: "overview", label: "Overview", icon: UserRound },
  { id: "skills", label: "Skills & competencies", icon: Gauge },
  { id: "outputs", label: "Outputs", icon: BriefcaseBusiness },
  { id: "history", label: "Role history", icon: History },
];

const pillarOptions = ["Cross-Pillar - Product/Data", "Institutional Backbone", "Pillar 1 - Insights Hub", "Pillar 2 - Innovation Lab", "Pillar 3 - Investment Catalyst"];
const statusOptions: PersonStatus[] = ["Active", "On leave"];

function clonePerson(person: Person): Person {
  return {
    ...person,
    expertise: [...person.expertise],
    skills: person.skills.map((skill) => ({ ...skill })),
  };
}

function createId(value: string) {
  const slug = value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

  return `${slug || "item"}-${Math.random().toString(36).slice(2, 7)}`;
}

function outputProgress(output: Output) {
  const done = output.activities.filter((activity) => activity.done).length;
  const total = output.activities.length;
  return {
    done,
    total,
    percent: total === 0 ? 0 : Math.round((done / total) * 100),
  };
}

function statusClass(status: PersonStatus | OutputStatus) {
  if (status === "Active" || status === "On track" || status === "Completed") {
    return "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-300";
  }

  if (status === "Delayed") {
    return "border-red-200 bg-red-50 text-red-800 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-300";
  }

  if (status === "In progress") {
    return "border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-300";
  }

  return "border-slate-200 bg-slate-100 text-slate-700 dark:border-neutral-700 dark:bg-neutral-900/50 dark:text-neutral-300";
}

function isrStatusClass(status: IsrStatus) {
  if (status === "Resolved") return "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-300";
  if (status === "In progress") return "border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-300";
  return "border-red-200 bg-red-50 text-red-800 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-300";
}

function progressColor(percent: number) {
  if (percent === 100) return "bg-emerald-600";
  if (percent > 0) return "bg-dd-orange";
  return "bg-neutral-300";
}

function persistPerson(person: Person) {
  writeStoredLynchpinProfile(person);
}

export function LynchpinWorkspace({ initialView = "dashboard" }: { initialView?: WorkspaceView } = {}) {
  const [person, setPerson] = useState<Person>(seedPerson);
  const [view, setView] = useState<WorkspaceView>(initialView);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<Person | null>(null);
  const [profileTab, setProfileTab] = useState<ProfileTab>("overview");
  const [outputs, setOutputs] = useState<Output[]>(seedOutputs);
  const [openOutputs, setOpenOutputs] = useState<string[]>([]);
  const [sheet, setSheet] = useState<SheetType | null>(null);
  const [toast, setToast] = useState("");
  const [skillName, setSkillName] = useState("");
  const [skillLevel, setSkillLevel] = useState(3);
  const [expertiseName, setExpertiseName] = useState("");
  const [form, setForm] = useState({
    title: seedPerson.title,
    pillar: seedPerson.pillar,
    capacity: String(seedPerson.capacity),
    status: seedPerson.status,
    bio: seedPerson.bio,
  });

  const toastTimer = useRef<number | null>(null);
  const sheetTrigger = useRef<HTMLButtonElement | null>(null);

  const totalActivities = useMemo(() => outputs.reduce((total, output) => total + output.activities.length, 0), [outputs]);
  const doneActivities = useMemo(
    () => outputs.reduce((total, output) => total + output.activities.filter((activity) => activity.done).length, 0),
    [outputs]
  );

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(LYNCHPIN_PROFILE_STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as { person?: Person };
      if (parsed.person) {
        setPerson(parsed.person);
      }
    } catch {
      setPerson(seedPerson);
    }
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimer.current) window.clearTimeout(toastTimer.current);
    };
  }, []);

  function showToast(message: string) {
    setToast(message);
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(""), 2200);
  }

  function cancelEdit() {
    if (draft) {
      setPerson(clonePerson(draft));
    }
    setDraft(null);
    setEditing(false);
    setSkillName("");
    setExpertiseName("");
  }

  function goView(nextView: WorkspaceView) {
    if (view === nextView) return;
    if (editing) cancelEdit();
    setView(nextView);
    window.scrollTo({ top: 0, behavior: "instant" });
  }

  function startEdit() {
    setDraft(clonePerson(person));
    setForm({
      title: person.title,
      pillar: person.pillar,
      capacity: String(person.capacity),
      status: person.status,
      bio: person.bio,
    });
    setEditing(true);
  }

  function saveEdit() {
    const capacity = Number(form.capacity);
    const nextPerson = {
      ...person,
      title: form.title.trim() || person.title,
      pillar: form.pillar,
      capacity: Number.isFinite(capacity) && capacity > 0 ? capacity : person.capacity,
      status: form.status,
      bio: form.bio.trim(),
    };

    setPerson(nextPerson);
    setDraft(null);
    setEditing(false);
    persistPerson(nextPerson);
    showToast("Profile updated");
  }

  function updatePhotoUrl(photoUrl?: string) {
    setPerson((current) => {
      const nextPerson = { ...current, photoUrl };
      persistPerson(nextPerson);
      return nextPerson;
    });
  }

  function handlePhotoChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      showToast("Choose an image file");
      return;
    }

    if (file.size > 3 * 1024 * 1024) {
      showToast("Choose an image under 3 MB");
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== "string") return;
      updatePhotoUrl(reader.result);
      showToast("Profile picture updated");
    };
    reader.onerror = () => showToast("Could not read that image");
    reader.readAsDataURL(file);
  }

  function removePhoto() {
    updatePhotoUrl(undefined);
    showToast("Profile picture removed");
  }

  function removeExpertise(item: string, index: number) {
    setPerson((current) => ({
      ...current,
      expertise: current.expertise.filter((expertise, itemIndex) => expertise !== item || itemIndex !== index),
    }));
  }

  function addExpertise() {
    const name = expertiseName.trim();
    if (!name) return;
    setPerson((current) => ({ ...current, expertise: [...current.expertise, name] }));
    setExpertiseName("");
  }

  function handleExpertiseKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Enter") {
      event.preventDefault();
      addExpertise();
    }
  }

  function updateSkill(id: string, level: number) {
    setPerson((current) => ({
      ...current,
      skills: current.skills.map((skill) => (skill.id === id ? { ...skill, level } : skill)),
    }));
  }

  function removeSkill(id: string) {
    setPerson((current) => ({
      ...current,
      skills: current.skills.filter((skill) => skill.id !== id),
    }));
  }

  function addSkill() {
    const name = skillName.trim();
    if (!name) {
      showToast("Enter a skill name first");
      return;
    }

    setPerson((current) => ({
      ...current,
      skills: [...current.skills, { id: createId(name), name, level: skillLevel }],
    }));
    setSkillName("");
  }

  function toggleOutput(outputId: string) {
    setOpenOutputs((current) => (current.includes(outputId) ? current.filter((id) => id !== outputId) : [...current, outputId]));
  }

  function toggleActivity(outputId: string, activityId: string) {
    setOutputs((current) =>
      current.map((output) =>
        output.id === outputId
          ? {
              ...output,
              activities: output.activities.map((activity) =>
                activity.id === activityId ? { ...activity, done: !activity.done } : activity
              ),
            }
          : output
      )
    );
  }

  function openSheet(nextSheet: SheetType, trigger: HTMLButtonElement | null) {
    sheetTrigger.current = trigger;
    setSheet(nextSheet);
  }

  function closeSheet() {
    setSheet(null);
    window.setTimeout(() => sheetTrigger.current?.focus(), 0);
  }

  function submitSheet(message: string) {
    closeSheet();
    showToast(message);
  }

  return (
    <main className="min-h-screen bg-[var(--bg)] text-[var(--ink)]">
      <TopWorkspaceNav person={person} view={view} goView={goView} />

      {view === "dashboard" ? (
        <DashboardView
          person={person}
          outputs={outputs}
          openOutputs={openOutputs}
          totalActivities={totalActivities}
          doneActivities={doneActivities}
          goProfile={() => goView("profile")}
          openSheet={openSheet}
          toggleOutput={toggleOutput}
          toggleActivity={toggleActivity}
        />
      ) : (
        <ProfileView
          person={person}
          outputs={outputs}
          editing={editing}
          tab={profileTab}
          form={form}
          skillName={skillName}
          skillLevel={skillLevel}
          expertiseName={expertiseName}
          setTab={setProfileTab}
          setForm={setForm}
          startEdit={startEdit}
          saveEdit={saveEdit}
          cancelEdit={cancelEdit}
          setSkillName={setSkillName}
          setSkillLevel={setSkillLevel}
          addSkill={addSkill}
          updateSkill={updateSkill}
          removeSkill={removeSkill}
          setExpertiseName={setExpertiseName}
          addExpertise={addExpertise}
          removeExpertise={removeExpertise}
          handleExpertiseKeyDown={handleExpertiseKeyDown}
          handlePhotoChange={handlePhotoChange}
          removePhoto={removePhoto}
        />
      )}

      {sheet ? (
        <ActionSheet
          sheet={sheet}
          closeSheet={closeSheet}
          submitSheet={submitSheet}
        />
      ) : null}

      <div
        role="status"
        aria-live="polite"
        className={`fixed bottom-6 left-1/2 z-50 -translate-x-1/2 rounded-full bg-neutral-950 px-4 py-2 text-sm font-medium text-white shadow-lg transition ${
          toast ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-3 opacity-0"
        }`}
      >
        {toast}
      </div>
    </main>
  );
}

function TopWorkspaceNav({
  person,
  view,
  goView,
}: {
  person: Person;
  view: WorkspaceView;
  goView: (view: WorkspaceView) => void;
}) {
  return (
    <header className="sticky top-0 z-20 border-b border-[var(--rule)] bg-[var(--bg)]/95 px-4 pt-[env(safe-area-inset-top)] backdrop-blur sm:px-6">
      <div className="mx-auto flex h-14 max-w-[1180px] items-center gap-3">
        <BrandLogo size="sm" />
        <nav className="flex items-center gap-1" aria-label="Lynchpin workspace">
          {(["dashboard", "profile"] as WorkspaceView[]).map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => goView(item)}
              className={`rounded-[7px] px-3 py-2 text-[13px] font-medium capitalize transition ${
                view === item
                  ? "bg-[var(--panel-2)] font-semibold text-[var(--ink)]"
                  : "text-[var(--ink-soft)] hover:bg-[var(--panel-2)] hover:text-[var(--ink)]"
              }`}
            >
              {item}
            </button>
          ))}
        </nav>
        <div className="flex-1" />
        <Link
          href="/gendashboard"
          className="inline-flex items-center gap-2 rounded-[8px] border border-[var(--rule)] bg-[var(--panel)] px-3 py-2 text-[13px] font-medium text-[var(--ink)] transition hover:border-[var(--rule-strong)] hover:bg-[var(--panel-2)]"
        >
          <Gauge className="size-4" aria-hidden="true" />
          <span className="hidden sm:inline">General dashboard</span>
          <span className="sm:hidden">General</span>
        </Link>
        <Avatar initials={person.initials} photoUrl={person.photoUrl} size="sm" />
      </div>
    </header>
  );
}

function DashboardView({
  person,
  outputs,
  openOutputs,
  totalActivities,
  doneActivities,
  goProfile,
  openSheet,
  toggleOutput,
  toggleActivity,
}: {
  person: Person;
  outputs: Output[];
  openOutputs: string[];
  totalActivities: number;
  doneActivities: number;
  goProfile: () => void;
  openSheet: (sheet: SheetType, trigger: HTMLButtonElement | null) => void;
  toggleOutput: (outputId: string) => void;
  toggleActivity: (outputId: string, activityId: string) => void;
}) {
  const activeOutputs = outputs.filter((output) => output.status !== "Completed").length;

  return (
    <div className="mx-auto max-w-[1180px] space-y-5 px-4 pb-20 pt-6 sm:px-6">
      <section className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <Avatar initials={person.initials} photoUrl={person.photoUrl} size="lg" />
          <div>
            <h1 className="text-[21px] font-semibold leading-tight tracking-normal">{person.name}</h1>
            <div className="mt-1 flex flex-wrap items-center gap-2 text-[13px] text-[var(--ink-soft)]">
              <span>
                {person.title} - {person.pillar}
              </span>
              <StatusPill status={person.status} />
            </div>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={goProfile} className="inline-flex items-center gap-2 rounded-[8px] border border-[var(--rule)] bg-[var(--panel)] px-3 py-2 text-sm font-medium transition hover:border-[var(--rule-strong)] hover:shadow-[var(--shadow)]">
            <UserRound className="size-4" aria-hidden="true" />
            View full profile
          </button>
          <button
            type="button"
            onClick={(event) => openSheet("leave", event.currentTarget)}
            className="inline-flex items-center gap-2 rounded-[8px] bg-dd-black px-3 py-2 text-sm font-medium text-white transition hover:bg-dd-red"
          >
            <Plus className="size-4" aria-hidden="true" />
            Request leave
          </button>
        </div>
      </section>

      <section className="rounded-[10px] border border-[var(--orange-soft)] bg-[var(--orange-soft)] p-4">
        <div className="flex gap-3">
          <AlertTriangle className="mt-0.5 size-[18px] shrink-0 text-[var(--orange)]" aria-hidden="true" />
          <div>
            <h2 className="text-sm font-semibold text-[var(--ink)]">Your workload has been "high load" for 9 days</h2>
            <p className="mt-1 text-sm leading-6 text-[var(--ink-soft)]">
              Two high-urgency Client outputs are due the same week. Worth flagging to your pillar lead before it tips into overwhelmed.
            </p>
          </div>
        </div>
      </section>

      <section className="grid gap-[14px] min-[800px]:grid-cols-[1.3fr_1fr_1fr]">
        <StatCard>
          <div className="flex items-center gap-4">
            <Ring value={27} max={40} />
            <div>
              <p className="text-sm font-semibold text-[var(--orange)]">High load</p>
              <p className="mt-1 text-xs leading-5 text-[var(--ink-soft)]">Complexity 3 - Urgency 5 - Stakeholder 5 - {totalActivities} activities</p>
            </div>
          </div>
        </StatCard>
        <StatCard>
          <p className="font-mono text-3xl font-semibold">{activeOutputs}</p>
          <p className="mt-1 text-sm font-medium">Active outputs</p>
          <p className="text-xs text-[var(--ink-soft)]">3 completed this quarter</p>
        </StatCard>
        <StatCard>
          <p className="font-mono text-3xl font-semibold">4 / 18</p>
          <p className="mt-1 text-sm font-medium">Annual leave days used</p>
          <p className="text-xs text-[var(--teal)]">Next leave in 41 days</p>
        </StatCard>
      </section>

      <section className="rounded-[12px] border border-[var(--rule)] bg-[var(--panel)] p-[18px] shadow-[var(--shadow)]">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="text-lg font-semibold">This week</h2>
            <p className="text-sm text-[var(--ink-soft)]">Mon 12 Oct - Sun 18 Oct - click a day for its meetings</p>
          </div>
          <p className="text-xs font-medium text-[var(--ink-soft)]">{doneActivities}/{totalActivities} activities checked</p>
        </div>
        <WeekStrip days={weekDays} />
      </section>

      <AssignedTicketsPanel tickets={assignedTickets} />

      <section className="grid gap-5 min-[900px]:grid-cols-[1fr_340px]">
        <OutputsAccordion outputs={outputs} openOutputs={openOutputs} toggleOutput={toggleOutput} toggleActivity={toggleActivity} />
        <DashboardSidebar openSheet={openSheet} />
      </section>
    </div>
  );
}

function OutputsAccordion({
  outputs,
  openOutputs,
  toggleOutput,
  toggleActivity,
}: {
  outputs: Output[];
  openOutputs: string[];
  toggleOutput: (outputId: string) => void;
  toggleActivity: (outputId: string, activityId: string) => void;
}) {
  return (
    <section>
      <div className="mb-3">
        <h2 className="text-lg font-semibold">Outputs assigned</h2>
        <p className="text-sm text-[var(--ink-soft)]">Click to see activities</p>
      </div>
      <div className="space-y-2.5">
        {outputs.map((output) => {
          const isOpen = openOutputs.includes(output.id);
          const progress = outputProgress(output);
          return (
            <article key={output.id} className="overflow-hidden rounded-[10px] border border-[var(--rule)] bg-[var(--panel)] shadow-[var(--shadow)]">
              <button
                type="button"
                onClick={() => toggleOutput(output.id)}
                aria-expanded={isOpen}
                className="grid w-full gap-3 p-4 text-left transition hover:bg-[var(--panel-2)] md:grid-cols-[1fr_132px_98px_126px]"
              >
                <span className="flex min-w-0 items-center gap-3">
                  <ChevronRight className={`size-4 shrink-0 transition ${isOpen ? "rotate-90" : ""}`} aria-hidden="true" />
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-semibold">{output.name}</span>
                    <span className="mt-1 inline-flex rounded-md bg-[var(--panel-2)] px-2 py-0.5 text-xs font-medium text-[var(--ink-soft)]">{output.domain}</span>
                  </span>
                </span>
                <span className="self-center">
                  <StatusPill status={output.status} />
                </span>
                <span className="self-center text-sm font-medium text-[var(--ink-soft)]">{output.deadline}</span>
                <span className="self-center">
                  <span className="flex items-center gap-2">
                    <span className="h-2 flex-1 rounded bg-[var(--panel-2)]">
                      <span className={`block h-2 rounded ${progressColor(progress.percent)}`} style={{ width: `${progress.percent}%` }} />
                    </span>
                    <span className="font-mono text-xs text-[var(--ink-soft)]">
                      {progress.done}/{progress.total}
                    </span>
                  </span>
                </span>
              </button>
              {isOpen ? (
                <div className="border-t border-[var(--rule)] bg-[var(--panel-2)] px-4 pb-4 pt-3 md:pl-12">
                  <div className="space-y-2 rounded-[8px] border border-[var(--rule)] bg-[var(--panel)] p-3">
                    {output.activities.map((activity) => (
                      <label key={activity.id} className="flex cursor-pointer items-center gap-3 text-sm">
                        <input
                          type="checkbox"
                          checked={activity.done}
                          onChange={() => toggleActivity(output.id, activity.id)}
                          className="size-4 accent-dd-red"
                        />
                        <span className={activity.done ? "text-[var(--ink-faint)] line-through" : "text-[var(--ink)]"}>{activity.name}</span>
                      </label>
                    ))}
                  </div>
                </div>
              ) : null}
            </article>
          );
        })}
      </div>
    </section>
  );
}

function AssignedTicketsPanel({ tickets }: { tickets: AssignedTicket[] }) {
  return (
    <section className="rounded-[12px] border border-[var(--rule)] bg-[var(--panel)] p-[18px] shadow-[var(--shadow)]">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">ISR tickets assigned to you</h2>
          <p className="text-sm text-[var(--ink-soft)]">Requests routed by skill ownership from other lynchpins</p>
        </div>
        <span className="rounded-full border border-[var(--rule)] bg-[var(--panel-2)] px-2.5 py-1 font-mono text-xs font-semibold text-[var(--ink-soft)]">
          {tickets.length} active
        </span>
      </div>
      <div className="mt-4 grid gap-2.5 lg:grid-cols-3">
        {tickets.map((ticket) => (
          <article key={ticket.id} className="rounded-[10px] border border-[var(--rule)] bg-[var(--panel-2)] p-3">
            <div className="flex items-start justify-between gap-3">
              <span className="flex min-w-0 items-center gap-2">
                <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-dd-orange font-mono text-xs font-bold text-neutral-950">
                  {ticket.requestorInitials}
                </span>
                <span className="min-w-0">
                  <span className="block truncate text-sm font-semibold">{ticket.subject}</span>
                  <span className="mt-0.5 block text-xs text-[var(--ink-soft)]">{ticket.requestor} - {ticket.opened}</span>
                </span>
              </span>
              <span className={`shrink-0 rounded-full border px-2 py-0.5 text-[11px] font-medium ${isrStatusClass(ticket.status)}`}>
                {ticket.status}
              </span>
            </div>
            <p className="mt-3 text-sm leading-5 text-[var(--ink-soft)]">{ticket.detail}</p>
            <p className="mt-3 rounded-md bg-[var(--panel)] px-2 py-1.5 text-xs font-medium text-[var(--ink-soft)]">
              {ticket.category} - assigned to {ticket.assignee}
            </p>
          </article>
        ))}
      </div>
    </section>
  );
}

function WeekStrip({ days }: { days: WeekDay[] }) {
  const [openDay, setOpenDay] = useState<number | null>(null);
  const dayRefs = useRef<Array<HTMLButtonElement | null>>([]);

  useEffect(() => {
    function handleKeyDown(event: globalThis.KeyboardEvent) {
      if (event.key === "Escape" && openDay !== null) {
        const closing = openDay;
        setOpenDay(null);
        window.requestAnimationFrame(() => dayRefs.current[closing]?.focus());
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [openDay]);

  function closePanel() {
    const closing = openDay;
    setOpenDay(null);
    if (closing !== null) {
      window.requestAnimationFrame(() => dayRefs.current[closing]?.focus());
    }
  }

  function moveFocus(index: number, direction: -1 | 1) {
    const next = (index + direction + days.length) % days.length;
    dayRefs.current[next]?.focus();
  }

  const selectedDay = openDay === null ? null : days[openDay];

  return (
    <div className="mt-4">
      <div role="group" aria-label="Days this week" className="flex gap-2.5 overflow-x-auto pb-1">
        {days.map((day, index) => {
          const events = day.items.filter((item) => !item.due).length;
          const deadlines = day.items.filter((item) => item.due).length;
          const selected = openDay === index;

          return (
            <button
              key={`${day.day}-${day.date}`}
              ref={(node) => {
                dayRefs.current[index] = node;
              }}
              type="button"
              aria-expanded={selected}
              aria-controls="week-day-panel"
              onClick={() => setOpenDay((current) => (current === index ? null : index))}
              onKeyDown={(event) => {
                if (event.key === "ArrowLeft") {
                  event.preventDefault();
                  moveFocus(index, -1);
                }
                if (event.key === "ArrowRight") {
                  event.preventDefault();
                  moveFocus(index, 1);
                }
              }}
              className={`w-[118px] shrink-0 rounded-[10px] border bg-[var(--panel-2)] p-3 text-left transition hover:border-[var(--rule-strong)] ${
                selected ? "border-[#d10d0d] bg-[var(--red-soft)] shadow-[inset_0_0_0_2px_#d10d0d]" : day.today ? "border-[#188038] bg-[var(--teal-soft)]" : "border-[var(--rule)]"
              }`}
            >
              <span className={`block text-xs font-semibold ${selected ? "text-[#d10d0d]" : day.today ? "text-[#188038]" : "text-[var(--ink-soft)]"}`}>
                {day.day} {day.date}
              </span>
              <span className="mt-3 block min-h-10 text-[11.5px] leading-5">
                {events ? <span className="block text-neutral-700 dark:text-[var(--ink)]">{events} {events === 1 ? "event" : "events"}</span> : null}
                {deadlines ? <span className="block font-medium text-dd-red">{deadlines} {deadlines === 1 ? "deadline" : "deadlines"}</span> : null}
                {!events && !deadlines ? <span className="italic text-[var(--ink-faint)]">Nothing scheduled</span> : null}
              </span>
            </button>
          );
        })}
      </div>

      {selectedDay ? (
        <div id="week-day-panel" role="region" aria-live="polite" className="mt-3 rounded-[10px] border border-[var(--rule)] bg-[var(--panel)] px-4 py-3">
          <div className="flex items-center justify-between gap-3 pb-1">
            <h3 className="text-sm font-semibold">{selectedDay.full}</h3>
            <button type="button" onClick={closePanel} className="rounded-md border border-[var(--rule)] px-2.5 py-1.5 text-xs font-medium text-[var(--ink-soft)] transition hover:bg-[var(--panel-2)]">
              Close
            </button>
          </div>

          {selectedDay.items.length ? (
            <div className="divide-y divide-[var(--rule)]">
              {selectedDay.items.map((item) => (
                <div key={`${selectedDay.full}-${item.title}-${item.start ?? "due"}`} className={`flex gap-3 py-3 ${item.due ? "text-dd-red" : ""}`}>
                  <span className="w-[98px] shrink-0 font-mono text-xs font-semibold text-[var(--ink-soft)]">
                    {item.due ? "Due" : item.allDay ? "All day" : `${item.start} - ${item.end}`}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-medium">{item.title}</span>
                    {item.location || item.provider ? (
                      <span className="mt-0.5 block truncate text-[11.5px] text-[var(--ink-soft)]">
                        {item.provider ?? item.location}
                        {item.url ? ` - ${item.url.replace("https://", "")}` : null}
                      </span>
                    ) : null}
                  </span>
                  {item.url ? (
                    <a
                      href={item.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`Join ${item.title} on ${item.provider ?? "Google Meet"} (opens in a new tab)`}
	                      title={`Join ${item.title}`}
	                      className="grid size-9 shrink-0 place-items-center self-center rounded-full bg-[#F4B400] text-neutral-950 no-underline shadow-[0_6px_14px_-9px_rgba(244,180,0,.9)] transition hover:bg-[#FBBC04] hover:shadow-[0_8px_18px_-10px_rgba(244,180,0,1)]"
                    >
	                      <Video className="size-4" strokeWidth={2.2} aria-hidden="true" />
	                      <span className="sr-only">Join</span>
                    </a>
                  ) : null}
                </div>
              ))}
            </div>
          ) : (
            <p className="border-t border-[var(--rule)] py-3 text-sm italic text-[var(--ink-faint)]">Nothing scheduled.</p>
          )}
        </div>
      ) : null}
    </div>
  );
}

function DashboardSidebar({ openSheet }: { openSheet: (sheet: SheetType, trigger: HTMLButtonElement | null) => void }) {
  return (
    <aside className="space-y-4">
      <section className="rounded-[12px] border border-[var(--rule)] bg-[var(--panel)] p-[18px] shadow-[var(--shadow)]">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-[var(--ink-soft)]">Leave & availability</h2>
        <div className="mt-4 space-y-3">
          <BalanceRow label="Annual" used={4} total={18} />
          <BalanceRow label="Sick" used={1} total={10} />
          <BalanceRow label="Study" used={0} total={3} />
        </div>
        <div className="mt-4 rounded-[10px] border border-[var(--teal-soft)] bg-[var(--teal-soft)] p-3">
          <div className="flex gap-3">
            <CalendarDays className="size-5 text-[var(--teal)]" aria-hidden="true" />
            <div>
              <p className="text-sm font-semibold text-[var(--ink)]">Nov 18-22 - Annual leave, approved</p>
              <p className="mt-1 text-xs text-[var(--ink-soft)]">Covered by Wanjiru Gitua</p>
            </div>
          </div>
        </div>
      </section>

      <section className="rounded-[12px] border border-[var(--rule)] bg-[var(--panel)] p-[18px] shadow-[var(--shadow)]">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-[var(--ink-soft)]">Quick actions</h2>
        <div className="mt-3 space-y-2">
          <ActionButton icon={CalendarDays} label="Request leave" onClick={(event) => openSheet("leave", event.currentTarget)} />
          <ActionButton icon={Laptop} label="Raise ISR ticket" onClick={(event) => openSheet("isr", event.currentTarget)} />
        </div>
      </section>

      <section className="rounded-[12px] border border-[var(--rule)] bg-[var(--panel)] p-[18px] shadow-[var(--shadow)]">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-[var(--ink-soft)]">Recent activity</h2>
        <div className="mt-4 space-y-4">
          <ActivityDot tone="teal" text="Manager approved your Nov 18-22 leave request" time="2 days ago" />
          <ActivityDot tone="orange" text='"Portfolio dashboard rollout" flagged as delayed' time="3 days ago" />
          <ActivityDot tone="teal" text='"Laptop running slow" moved to in progress' time="5 days ago" />
          <ActivityDot tone="slate" text='You were added to "IMM pilot workshop"' time="1 week ago" />
        </div>
      </section>
    </aside>
  );
}

function ProfileView({
  person,
  outputs,
  editing,
  tab,
  form,
  skillName,
  skillLevel,
  expertiseName,
  setTab,
  setForm,
  startEdit,
  saveEdit,
  cancelEdit,
  setSkillName,
  setSkillLevel,
  addSkill,
  updateSkill,
  removeSkill,
  setExpertiseName,
  addExpertise,
  removeExpertise,
  handleExpertiseKeyDown,
  handlePhotoChange,
  removePhoto,
}: {
  person: Person;
  outputs: Output[];
  editing: boolean;
  tab: ProfileTab;
  form: { title: string; pillar: string; capacity: string; status: PersonStatus; bio: string };
  skillName: string;
  skillLevel: number;
  expertiseName: string;
  setTab: (tab: ProfileTab) => void;
  setForm: React.Dispatch<React.SetStateAction<{ title: string; pillar: string; capacity: string; status: PersonStatus; bio: string }>>;
  startEdit: () => void;
  saveEdit: () => void;
  cancelEdit: () => void;
  setSkillName: (name: string) => void;
  setSkillLevel: (level: number) => void;
  addSkill: () => void;
  updateSkill: (id: string, level: number) => void;
  removeSkill: (id: string) => void;
  setExpertiseName: (name: string) => void;
  addExpertise: () => void;
  removeExpertise: (item: string, index: number) => void;
  handleExpertiseKeyDown: (event: KeyboardEvent<HTMLInputElement>) => void;
  handlePhotoChange: (event: ChangeEvent<HTMLInputElement>) => void;
  removePhoto: () => void;
}) {
  const photoInputRef = useRef<HTMLInputElement>(null);

  return (
    <div className="mx-auto max-w-[1180px] space-y-5 px-4 pb-20 pt-6 sm:px-6">
      {editing ? (
        <section className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm font-medium text-red-800 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-300">
          <div className="flex items-center gap-2">
            <Pencil className="size-4" aria-hidden="true" />
            You're editing this profile. Changes are visible everywhere else once saved.
          </div>
        </section>
      ) : null}

      <section className="rounded-xl border border-neutral-200 bg-white p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-4">
            <div className="space-y-2">
              <Avatar initials={person.initials} photoUrl={person.photoUrl} size="xl" />
              <input ref={photoInputRef} type="file" accept="image/*" onChange={handlePhotoChange} className="sr-only" />
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => photoInputRef.current?.click()}
                  className="rounded-md border border-neutral-200 px-2 py-1 text-xs font-medium text-neutral-700 transition hover:bg-neutral-50"
                >
                  {person.photoUrl ? "Change photo" : "Add photo"}
                </button>
                {person.photoUrl ? (
                  <button
                    type="button"
                    onClick={removePhoto}
                    className="rounded-md px-2 py-1 text-xs font-medium text-neutral-500 transition hover:bg-neutral-50 hover:text-dd-red"
                  >
                    Remove
                  </button>
                ) : null}
              </div>
            </div>
            <div>
              <h1 className="text-2xl font-semibold tracking-tight">{person.name}</h1>
              <p className="mt-1 text-sm text-neutral-600">
                {person.title} - {person.pillar}
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <StatusPill status={person.status} />
                <span className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-300">27 · High load</span>
                <span className="rounded-full border border-neutral-200 bg-neutral-50 px-2.5 py-1 text-xs font-medium text-neutral-600">
                  Joined DD · {person.joined}
                </span>
              </div>
            </div>
          </div>
          {editing ? (
            <div className="flex gap-2">
              <button type="button" onClick={saveEdit} className="inline-flex items-center gap-2 rounded-lg bg-dd-black px-3 py-2 text-sm font-medium text-white transition hover:bg-dd-red">
                <Save className="size-4" aria-hidden="true" />
                Save changes
              </button>
              <button type="button" onClick={cancelEdit} className="inline-flex items-center gap-2 rounded-lg border border-neutral-200 px-3 py-2 text-sm font-medium transition hover:bg-neutral-50">
                <X className="size-4" aria-hidden="true" />
                Cancel
              </button>
            </div>
          ) : (
            <button type="button" onClick={startEdit} className="inline-flex items-center gap-2 rounded-lg bg-dd-black px-3 py-2 text-sm font-medium text-white transition hover:bg-dd-red">
              <Pencil className="size-4" aria-hidden="true" />
              Edit profile
            </button>
          )}
        </div>
      </section>

      <section className="grid gap-5 min-[860px]:grid-cols-[300px_1fr]">
        <aside className="space-y-4">
          <section className="rounded-xl border border-neutral-200 bg-white p-4">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-neutral-500">Details</h2>
            <div className="mt-4 space-y-3">
              <DetailRow label="Job title">
                {editing ? (
                  <input
                    value={form.title}
                    onChange={(event) => setForm((current) => ({ ...current, title: event.target.value }))}
                    className="w-[150px] rounded-lg border border-neutral-200 bg-white px-2 py-1 text-sm"
                  />
                ) : (
                  person.title
                )}
              </DetailRow>
              <DetailRow label="Organisational alignment">
                {editing ? (
                  <select
                    value={form.pillar}
                    onChange={(event) => setForm((current) => ({ ...current, pillar: event.target.value }))}
                    className="max-w-[170px] rounded-lg border border-neutral-200 bg-white px-2 py-1 text-sm"
                  >
                    {pillarOptions.map((pillar) => (
                      <option key={pillar}>{pillar}</option>
                    ))}
                  </select>
                ) : (
                  person.pillar
                )}
              </DetailRow>
              <DetailRow label="Weekly capacity">
                {editing ? (
                  <input
                    type="number"
                    value={form.capacity}
                    onChange={(event) => setForm((current) => ({ ...current, capacity: event.target.value }))}
                    className="w-[76px] rounded-lg border border-neutral-200 bg-white px-2 py-1 text-sm"
                  />
                ) : (
                  `${person.capacity}h`
                )}
              </DetailRow>
              <DetailRow label="Status">
                {editing ? (
                  <select
                    value={form.status}
                    onChange={(event) => setForm((current) => ({ ...current, status: event.target.value as PersonStatus }))}
                    className="rounded-lg border border-neutral-200 bg-white px-2 py-1 text-sm"
                  >
                    {statusOptions.map((status) => (
                      <option key={status}>{status}</option>
                    ))}
                  </select>
                ) : (
                  person.status
                )}
              </DetailRow>
              <DetailRow label="Email">{person.email}</DetailRow>
            </div>
          </section>

          <section className="rounded-xl border border-neutral-200 bg-white p-4">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-neutral-500">Current workload</h2>
            <div className="mt-4 flex items-center gap-4">
              <Ring value={27} max={40} compact />
              <div>
                <p className="text-sm font-semibold text-amber-800">High load</p>
                <p className="mt-1 text-xs text-neutral-500">6 active outputs</p>
              </div>
            </div>
          </section>

          <section className="rounded-xl border border-neutral-200 bg-white p-4">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-neutral-500">Expertise areas</h2>
            <div className="mt-3 flex flex-wrap gap-2">
              {person.expertise.length ? (
                person.expertise.map((item, index) => (
                  <span key={`${item}-${index}`} className="inline-flex items-center gap-1 rounded-md bg-neutral-100 px-2 py-1 text-xs font-medium text-neutral-700">
                    {item}
                    {editing ? (
                      <button type="button" onClick={() => removeExpertise(item, index)} className="rounded-full p-0.5 text-neutral-500 hover:bg-white hover:text-neutral-950 dark:hover:text-[var(--ink)]" aria-label={`Remove ${item}`}>
                        <X className="size-3" aria-hidden="true" />
                      </button>
                    ) : null}
                  </span>
                ))
              ) : (
                <p className="text-sm text-neutral-500">No expertise areas yet.</p>
              )}
            </div>
            {editing ? (
              <div className="mt-3 flex gap-2">
                <input
                  value={expertiseName}
                  onChange={(event) => setExpertiseName(event.target.value)}
                  onKeyDown={handleExpertiseKeyDown}
                  placeholder="Add area, press Enter"
                  className="min-w-0 flex-1 rounded-lg border border-neutral-200 bg-white px-3 py-2 text-sm"
                />
                <button type="button" onClick={addExpertise} className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-dd-black text-white transition hover:bg-dd-red" aria-label="Add expertise area">
                  <Plus className="size-4" aria-hidden="true" />
                </button>
              </div>
            ) : null}
          </section>
        </aside>

        <section className="rounded-xl border border-neutral-200 bg-white">
          <div className="border-b border-neutral-200 px-4 pt-3">
            <div role="tablist" aria-label="Profile sections" className="flex gap-1 overflow-x-auto">
              {profileTabs.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="tab"
                    aria-selected={tab === item.id}
                    aria-controls={`profile-panel-${item.id}`}
                    onClick={() => setTab(item.id)}
                    className={`inline-flex shrink-0 items-center gap-2 border-b-2 px-3 py-3 text-sm font-medium ${
                      tab === item.id ? "border-dd-red text-neutral-950 dark:text-[var(--ink)]" : "border-transparent text-neutral-500 hover:text-neutral-900 dark:hover:text-[var(--ink)]"
                    }`}
                  >
                    <Icon className="size-4" aria-hidden="true" />
                    {item.label}
                  </button>
                );
              })}
            </div>
          </div>
          <div className="p-4">
            {tab === "overview" ? (
              <OverviewPanel person={person} editing={editing} form={form} setForm={setForm} />
            ) : tab === "skills" ? (
              <SkillsPanel
                person={person}
                editing={editing}
                skillName={skillName}
                skillLevel={skillLevel}
                setSkillName={setSkillName}
                setSkillLevel={setSkillLevel}
                addSkill={addSkill}
                updateSkill={updateSkill}
                removeSkill={removeSkill}
              />
            ) : tab === "outputs" ? (
              <OutputsTable outputs={outputs} />
            ) : (
              <RoleHistory person={person} />
            )}
          </div>
        </section>
      </section>
    </div>
  );
}

function OverviewPanel({
  person,
  editing,
  form,
  setForm,
}: {
  person: Person;
  editing: boolean;
  form: { bio: string };
  setForm: React.Dispatch<React.SetStateAction<{ title: string; pillar: string; capacity: string; status: PersonStatus; bio: string }>>;
}) {
  return (
    <div id="profile-panel-overview" role="tabpanel" className="space-y-4">
      <section className="rounded-xl border border-neutral-200 bg-neutral-50 p-4">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-neutral-500">Bio</h2>
        {editing ? (
          <textarea
            value={form.bio}
            onChange={(event) => setForm((current) => ({ ...current, bio: event.target.value }))}
            rows={7}
            className="mt-3 w-full rounded-lg border border-neutral-200 bg-white p-3 text-sm leading-6"
          />
        ) : (
          <p className="mt-3 text-sm leading-7 text-neutral-700">{person.bio}</p>
        )}
      </section>
      <section className="rounded-xl border border-neutral-200 bg-neutral-50 p-4">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-neutral-500">Recent deliverables</h2>
        <div className="mt-3 divide-y divide-neutral-200 overflow-hidden rounded-lg border border-neutral-200 bg-white">
          <Deliverable name="DISAS requirements tracker" status="Completed" tone="teal" />
          <Deliverable name="Product analytics baseline" status="Completed" tone="teal" />
          <Deliverable name="Portfolio dashboard rollout" status="Delayed" tone="red" />
        </div>
      </section>
    </div>
  );
}

function SkillsPanel({
  person,
  editing,
  skillName,
  skillLevel,
  setSkillName,
  setSkillLevel,
  addSkill,
  updateSkill,
  removeSkill,
}: {
  person: Person;
  editing: boolean;
  skillName: string;
  skillLevel: number;
  setSkillName: (name: string) => void;
  setSkillLevel: (level: number) => void;
  addSkill: () => void;
  updateSkill: (id: string, level: number) => void;
  removeSkill: (id: string) => void;
}) {
  return (
    <div id="profile-panel-skills" role="tabpanel" className="space-y-3">
      {person.skills.length ? (
        person.skills.map((skill) => (
          <div key={skill.id} className="grid gap-3 rounded-lg border border-neutral-200 bg-neutral-50 p-3 sm:grid-cols-[1fr_180px_auto]">
            <div>
              <p className="text-sm font-semibold">{skill.name}</p>
              <div className="mt-2 h-2 rounded bg-neutral-200">
                <div className="h-2 rounded bg-emerald-600" style={{ width: `${skill.level * 20}%` }} />
              </div>
            </div>
            <div className="flex items-center gap-2 self-center">
              {editing ? (
                <select
                  value={skill.level}
                  onChange={(event) => updateSkill(skill.id, Number(event.target.value))}
                  className="rounded-lg border border-neutral-200 bg-white px-2 py-1 text-sm"
                >
                  {[1, 2, 3, 4, 5].map((level) => (
                    <option key={level} value={level}>
                      {level} / 5
                    </option>
                  ))}
                </select>
              ) : (
                <span className="font-mono text-sm text-neutral-600">{skill.level} / 5</span>
              )}
            </div>
            {editing ? (
              <button type="button" onClick={() => removeSkill(skill.id)} className="flex size-8 items-center justify-center rounded-lg border border-neutral-200 bg-white text-neutral-600 hover:text-dd-red" aria-label={`Remove ${skill.name}`}>
                <X className="size-4" aria-hidden="true" />
              </button>
            ) : null}
          </div>
        ))
      ) : (
        <div className="rounded-lg border border-neutral-200 bg-neutral-50 p-4 text-sm text-neutral-500">No skills recorded yet.</div>
      )}

      {editing ? (
        <div className="grid gap-2 rounded-lg border border-neutral-200 bg-white p-3 sm:grid-cols-[1fr_110px_auto]">
          <input
            value={skillName}
            onChange={(event) => setSkillName(event.target.value)}
            placeholder="Skill name"
            className="rounded-lg border border-neutral-200 bg-white px-3 py-2 text-sm"
          />
          <select
            value={skillLevel}
            onChange={(event) => setSkillLevel(Number(event.target.value))}
            className="rounded-lg border border-neutral-200 bg-white px-3 py-2 text-sm"
          >
            {[1, 2, 3, 4, 5].map((level) => (
              <option key={level} value={level}>
                {level} / 5
              </option>
            ))}
          </select>
          <button type="button" onClick={addSkill} className="inline-flex items-center justify-center gap-2 rounded-lg bg-dd-black px-3 py-2 text-sm font-medium text-white transition hover:bg-dd-red">
            <Plus className="size-4" aria-hidden="true" />
            Add
          </button>
        </div>
      ) : null}
    </div>
  );
}

function OutputsTable({ outputs }: { outputs: Output[] }) {
  return (
    <div id="profile-panel-outputs" role="tabpanel">
      <div className="overflow-hidden rounded-lg border border-neutral-200">
        <table className="w-full min-w-[640px] text-left text-sm">
          <thead className="bg-neutral-50 text-xs uppercase tracking-wider text-neutral-500">
            <tr>
              <th className="px-3 py-3 font-semibold">Output</th>
              <th className="px-3 py-3 font-semibold">Domain</th>
              <th className="px-3 py-3 font-semibold">Status</th>
              <th className="px-3 py-3 font-semibold">Deadline</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-200">
            {outputs.map((output) => (
              <tr key={output.id}>
                <td className="px-3 py-3 font-medium">{output.name}</td>
                <td className="px-3 py-3 text-neutral-600">{output.domain}</td>
                <td className="px-3 py-3">
                  <StatusPill status={output.status} />
                </td>
                <td className="px-3 py-3 text-neutral-600">{output.deadline}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-3 text-sm text-neutral-500">Outputs are managed from Workstreams, not edited here.</p>
    </div>
  );
}

function RoleHistory({ person }: { person: Person }) {
  return (
    <div id="profile-panel-history" role="tabpanel" className="space-y-5">
      <TimelineItem
        active
        title={`${person.title} - ${person.pillar}`}
        dates="Jan 2026 - present"
        detail="Builds product and data systems for portfolio visibility, DISAS requirements and internal decision intelligence."
      />
      <TimelineItem
        title="Product & Data Systems Associate"
        dates="Mar 2024 - Dec 2025"
        detail="Supported dashboard prototyping, data-quality workflows and product requirements across DD systems."
      />
      <p className="text-sm text-neutral-500">Role changes are recorded here for historical review.</p>
    </div>
  );
}

function ActionSheet({
  sheet,
  closeSheet,
  submitSheet,
}: {
  sheet: SheetType;
  closeSheet: () => void;
  submitSheet: (message: string) => void;
}) {
  const [ticketCategory, setTicketCategory] = useState<IsrCategory>("Pillar I");
  const [ticketAssigneeId, setTicketAssigneeId] = useState("zaki-james");
  const ticketAssignee = consultants.find((consultant) => consultant.id === ticketAssigneeId) ?? consultants[0];
  const sheetDetails = {
    leave: {
      title: "Request leave",
      description: "Goes to your line manager, then HR, for approval.",
      toast: "Leave request submitted - sent to your manager.",
    },
    isr: {
      title: "Raise an ISR ticket",
      description: "Pick the service area, then choose the specific lynchpin this should go to.",
      toast: "ISR ticket submitted.",
    },
  }[sheet];

  useEffect(() => {
    function handleKeyDown(event: globalThis.KeyboardEvent) {
      if (event.key === "Escape") closeSheet();
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [closeSheet]);

  useEffect(() => {
    if (sheet === "isr") {
      setTicketCategory("Pillar I");
      setTicketAssigneeId("zaki-james");
    }
  }, [sheet]);

  const submitMessage = sheet === "isr" ? `ISR ticket assigned to ${ticketAssignee.name}.` : sheetDetails.toast;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[rgba(20,16,12,.4)] p-4" onMouseDown={closeSheet}>
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="sheet-title"
        className="w-full max-w-[420px] rounded-[14px] border border-[var(--rule)] bg-[var(--panel)] p-[22px] shadow-[var(--shadow)]"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id="sheet-title" className="text-lg font-semibold">
              {sheetDetails.title}
            </h2>
            <p className="mt-1 text-sm leading-6 text-[var(--ink-soft)]">{sheetDetails.description}</p>
          </div>
          <button type="button" onClick={closeSheet} className="flex size-8 items-center justify-center rounded-[8px] border border-[var(--rule)] transition hover:bg-[var(--panel-2)]" aria-label="Close dialog">
            <X className="size-4" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-4 space-y-3">
          {sheet === "leave" ? (
            <>
              <Field label="Leave type">
                <select className="field-input">
                  {["Annual", "Sick", "Study", "Compassionate", "Unpaid", "Off-day", "Other"].map((type) => (
                    <option key={type}>{type}</option>
                  ))}
                </select>
              </Field>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Start date">
                  <input type="date" className="field-input" />
                </Field>
                <Field label="End date">
                  <input type="date" className="field-input" />
                </Field>
              </div>
              <Field label="Who covers your outputs?">
                <textarea rows={3} className="field-input" />
              </Field>
            </>
          ) : sheet === "isr" ? (
            <>
	              <Field label="Service area">
	                <select value={ticketCategory} onChange={(event) => setTicketCategory(event.target.value as IsrCategory)} className="field-input">
	                  {isrCategories.map((type) => (
	                    <option key={type} value={type}>
                        {type}
                      </option>
                  ))}
                </select>
              </Field>
                <Field label="Specific lynchpin">
                  <select value={ticketAssigneeId} onChange={(event) => setTicketAssigneeId(event.target.value)} className="field-input">
                    {consultants.map((consultant) => (
                      <option key={consultant.id} value={consultant.id}>
                        {consultant.name}
                      </option>
                    ))}
                  </select>
                </Field>
                <div className="rounded-[10px] border border-[var(--rule)] bg-[var(--panel-2)] p-3">
                  <p className="text-xs font-semibold uppercase tracking-wider text-[var(--ink-soft)]">Going to</p>
                  <div className="mt-2 flex items-center gap-3">
                    <span className="flex size-8 items-center justify-center rounded-full bg-dd-orange font-mono text-xs font-bold text-neutral-950">
                      {ticketAssignee.initials}
                    </span>
                    <div>
                      <p className="text-sm font-semibold text-[var(--ink)]">{ticketAssignee.name}</p>
                      <p className="text-xs text-[var(--ink-soft)]">{ticketCategory} - {ticketAssignee.role}</p>
                    </div>
                  </div>
                </div>
              <Field label="Subject">
                <input type="text" className="field-input" />
              </Field>
              <Field label="Description">
                <textarea rows={4} className="field-input" />
              </Field>
            </>
          ) : null}
        </div>

        <div className="mt-5 flex gap-2">
          <button type="button" onClick={() => submitSheet(submitMessage)} className="inline-flex flex-1 items-center justify-center gap-2 rounded-[8px] bg-[var(--teal)] px-3 py-2 text-sm font-medium text-white transition hover:bg-dd-red">
            <Check className="size-4" aria-hidden="true" />
            Submit
          </button>
          <button type="button" onClick={closeSheet} className="inline-flex items-center justify-center gap-2 rounded-[8px] border border-[var(--rule)] px-3 py-2 text-sm font-medium transition hover:bg-[var(--panel-2)]">
            Cancel
          </button>
        </div>
      </section>
    </div>
  );
}

function Avatar({ initials, photoUrl, size }: { initials: string; photoUrl?: string; size: "sm" | "lg" | "xl" }) {
  const sizeClass = size === "xl" ? "size-[72px] text-xl" : size === "lg" ? "size-14 text-lg" : "size-7 text-xs";

  return (
    <span
      className={`flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-dd-orange font-mono font-bold text-neutral-950 ${sizeClass}`}
    >
      {photoUrl ? <img src={photoUrl} alt="" className="size-full object-cover" /> : initials}
    </span>
  );
}

function StatusPill({ status }: { status: PersonStatus | OutputStatus }) {
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium ${statusClass(status)}`}>
      <span className="size-1.5 rounded-full bg-current" aria-hidden="true" />
      {status}
    </span>
  );
}

function Ring({ value, max, compact = false }: { value: number; max: number; compact?: boolean }) {
  const percent = Math.round((value / max) * 100);
  return (
    <div
      className={`grid shrink-0 place-items-center rounded-full ${compact ? "size-16" : "size-20"}`}
      style={{ background: `conic-gradient(var(--dd-orange) ${percent}%, var(--rule) 0)` }}
      aria-label={`Workload score ${value} out of ${max}`}
    >
      <div className={`grid place-items-center rounded-full bg-[var(--panel)] ${compact ? "size-12" : "size-14"}`}>
        <span className="font-mono text-xl font-semibold leading-none">{value}</span>
        {!compact ? <span className="font-mono text-[11px] text-[var(--ink-soft)]">/ {max}</span> : null}
      </div>
    </div>
  );
}

function StatCard({ children }: { children: React.ReactNode }) {
  return <div className="rounded-[12px] border border-[var(--rule)] bg-[var(--panel)] p-[18px] shadow-[var(--shadow)]">{children}</div>;
}

function BalanceRow({ label, used, total }: { label: string; used: number; total: number }) {
  return (
    <div className="grid grid-cols-[80px_1fr_54px] items-center gap-3 text-sm">
      <span className="font-medium">{label}</span>
      <span className="h-2 rounded bg-[var(--panel-2)]">
        <span className="block h-2 rounded bg-emerald-600" style={{ width: `${(used / total) * 100}%` }} />
      </span>
      <span className="text-right font-mono text-xs text-[var(--ink-soft)]">
        {used}/{total}
      </span>
    </div>
  );
}

function ActionButton({ icon: Icon, label, onClick }: { icon: LucideIcon; label: string; onClick: React.MouseEventHandler<HTMLButtonElement> }) {
  return (
    <button type="button" onClick={onClick} className="flex w-full items-center gap-3 rounded-[8px] border border-[var(--rule)] bg-[var(--panel-2)] px-3 py-2 text-left text-sm font-medium transition hover:bg-[var(--panel)]">
      <Icon className="size-4 text-dd-red" aria-hidden="true" />
      {label}
    </button>
  );
}

function ActivityDot({ tone, text, time }: { tone: "teal" | "orange" | "slate"; text: string; time: string }) {
  const dot = tone === "teal" ? "bg-emerald-600" : tone === "orange" ? "bg-dd-orange" : "bg-slate-400";
  return (
    <div className="flex gap-3">
      <span className={`mt-1.5 size-2.5 shrink-0 rounded-full ${dot}`} />
      <div>
        <p className="text-sm leading-5">{text}</p>
        <p className="mt-1 text-xs text-[var(--ink-soft)]">{time}</p>
      </div>
    </div>
  );
}

function DetailRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4 border-b border-neutral-100 pb-3 last:border-0 last:pb-0">
      <span className="text-xs font-semibold uppercase tracking-wider text-neutral-500">{label}</span>
      <span className="text-right text-sm font-medium text-neutral-800 dark:text-[var(--ink)]">{children}</span>
    </div>
  );
}

function Deliverable({ name, status, tone }: { name: string; status: string; tone: "teal" | "red" }) {
  return (
    <div className="flex items-center justify-between gap-3 px-3 py-3 text-sm">
      <span className="font-medium">{name}</span>
      <span
        className={`rounded-full px-2 py-1 text-xs font-medium ${
          tone === "teal"
            ? "bg-emerald-50 text-emerald-800 dark:bg-emerald-950/30 dark:text-emerald-300"
            : "bg-red-50 text-red-800 dark:bg-red-950/30 dark:text-red-300"
        }`}
      >
        {status}
      </span>
    </div>
  );
}

function TimelineItem({ active = false, title, dates, detail }: { active?: boolean; title: string; dates: string; detail: string }) {
  return (
    <div className="grid grid-cols-[18px_1fr] gap-3">
      <div className="flex flex-col items-center">
        <span className={`size-3 rounded-full ${active ? "bg-dd-red" : "bg-emerald-600"}`} />
        <span className="mt-1 h-full w-px bg-neutral-200" />
      </div>
      <div className="pb-5">
        <p className="font-semibold">{title}</p>
        <p className="mt-1 text-sm text-neutral-500">{dates}</p>
        <p className="mt-2 text-sm leading-6 text-neutral-700">{detail}</p>
      </div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block text-sm font-medium text-[var(--ink-soft)]">
      {label}
      <span className="mt-1 block">{children}</span>
    </label>
  );
}
