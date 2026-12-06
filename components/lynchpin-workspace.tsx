"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { ChangeEvent, FormEvent, KeyboardEvent } from "react";
import Link from "next/link";
import { signOut } from "next-auth/react";
import type { LucideIcon } from "lucide-react";
import {
  BriefcaseBusiness,
  CalendarDays,
  Check,
  ChevronRight,
  Gauge,
  History,
  Laptop,
  LogOut,
  Settings,
  Pencil,
  Plus,
  Save,
  UserRound,
  X,
} from "lucide-react";
import { BrandLogo } from "@/components/brand-logo";
import { MonthlyOutputsPanel } from "@/components/monthly-outputs-panel";
import { NotificationBell } from "@/components/notification-bell";
import { GoogleCalendarConnection } from "@/components/google-calendar-connection";
import { GoogleCalendarWeek } from "@/components/google-calendar-week";

type WorkspaceView = "dashboard" | "profile";
type ProfileTab = "overview" | "skills" | "outputs" | "history";
type SheetType = "leave" | "isr" | "operational";
type PersonStatus = "Active" | "Out of Office" | "Do Not Disturb" | "Sick";
type OutputStatus = "Delayed" | "In progress" | "Not started" | "On track" | "Completed" | "Cancelled";
type OutputDomain = "Pillar" | "Client" | "Internal Ops";
type IsrCategory = "Pillar I" | "Pillar II" | "Pillar III" | "Admin" | "Comms" | "Finance" | "Institutional Stewardship";
type IsrStatus = "Open" | "In progress" | "Resolved";

type Skill = {
  id: string;
  name: string;
  level: number;
};

type Person = {
  id?: string;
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
  week?: number;
};

type Output = {
  id: string;
  source: "workstream" | "monthly";
  ownerConsultantId: string;
  name: string;
  domain: OutputDomain;
  domainKey: "pillar" | "client" | "internal_ops";
  alignmentId: string | null;
  status: OutputStatus;
  statusKey: "not_started" | "in_progress" | "completed" | "delayed" | "cancelled";
  deadline: string;
  deadlineValue: string;
  periodYear?: number;
  periodMonth?: number;
  score: number;
  timeRequirementHours: number;
  supportingConsultantIds: string[];
  activities: Activity[];
};

type RoleAssignment = {
  id: string;
  title: string;
  responsibilities: string | null;
  startDate: string;
  endDate: string | null;
};

type AlignmentOptions = {
  pillars: Array<{ id: string; name: string }>;
  portfolios: Array<{ id: string; name: string; pillarId: string }>;
  clients: Array<{ id: string; name: string }>;
  clientProjects: Array<{ id: string; name: string; clientId: string }>;
  internalFunctions: Array<{ id: string; name: string }>;
};
type WorkItemOption = { id: string; name: string; category: string };

type AssignedTicket = {
  id: string;
  requestor: string;
  requestorInitials: string;
  requestorImage?: string | null;
  category: IsrCategory;
  assignee: string;
  assigneeInitials: string;
  assigneeImage?: string | null;
  subject: string;
  detail: string;
  status: IsrStatus;
  opened: string;
};

type LeaveRequest = {
  id: string;
  leaveType: string;
  startDate: string;
  endDate: string;
  workloadSupportNote: string | null;
  status: "pending_manager" | "pending_hr" | "approved" | "declined" | "adjustment_requested";
  managerNote: string | null;
  hrNote: string | null;
};

type LeaveResubmission = Pick<LeaveRequest, "leaveType" | "startDate" | "endDate" | "workloadSupportNote">;

function dateInputValue(value: string) {
  return value.slice(0, 10);
}

function displayDate(value: string) {
  const date = dateInputValue(value);
  return new Date(`${date}T00:00:00.000Z`).toLocaleDateString("en", { day: "numeric", month: "short", timeZone: "UTC" });
}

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

const profileTabs: Array<{ id: ProfileTab; label: string; icon: LucideIcon }> = [
  { id: "overview", label: "Overview", icon: UserRound },
  { id: "skills", label: "Skills & competencies", icon: Gauge },
  { id: "outputs", label: "Outputs", icon: BriefcaseBusiness },
  { id: "history", label: "Role history", icon: History },
];

const pillarOptions = ["Cross-Pillar - Product/Data", "Institutional Backbone", "Pillar 1 - Insights Hub", "Pillar 2 - Innovation Lab", "Pillar 3 - Investment Catalyst"];
const statusOptions: PersonStatus[] = ["Active", "Out of Office", "Do Not Disturb", "Sick"];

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

function currentEastAfricaWeek() {
  const day = Number(new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Nairobi", day: "2-digit" }).format(new Date()));
  return Math.min(4, Math.ceil(day / 7));
}

function statusClass(status: PersonStatus | OutputStatus) {
  if (status === "Active" || status === "On track" || status === "Completed") {
    return "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-300";
  }

  if (status === "Do Not Disturb" || status === "Delayed") {
    return "border-red-200 bg-red-50 text-red-800 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-300";
  }

  if (status === "Sick") {
    return "border-blue-200 bg-blue-50 text-blue-800 dark:border-blue-900/60 dark:bg-blue-950/30 dark:text-blue-300";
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

function personFromApi(profile: any): Person {
  const name = profile.user?.name?.trim() || profile.user?.email?.split("@")[0] || "Lynchpin";
  const status: PersonStatus = profile.status === "on_leave" ? "Out of Office" : profile.status === "unavailable" ? "Do Not Disturb" : profile.status === "sick" ? "Sick" : "Active";
  return {
    id: profile.id,
    name,
    initials: name.split(/\s+/).filter(Boolean).slice(0, 2).map((part: string) => part[0]?.toUpperCase()).join("") || "??",
    photoUrl: profile.user?.image ?? undefined,
    title: profile.jobTitle || "Lynchpin",
    pillar: profile.organisationalAlignment || "Not set",
    capacity: profile.weeklyCapacityHours ?? 40,
    status,
    email: profile.user?.email ?? "",
    joined: profile.createdAt ? new Date(profile.createdAt).toLocaleDateString("en", { month: "long", year: "numeric" }) : "",
    bio: profile.bio ?? "",
    expertise: profile.expertise ?? [],
    skills: (profile.skills ?? []).map((skill: any) => ({ id: skill.id, name: skill.name, level: skill.proficiency ?? 3 })),
  };
}

function profilePatchPayload(person: Person) {
  return {
    name: person.name,
    jobTitle: person.title,
    organisationalAlignment: person.pillar,
    weeklyCapacityHours: person.capacity,
    bio: person.bio,
    skills: person.skills.map((skill) => ({ name: skill.name, proficiency: skill.level })),
    expertise: person.expertise,
  };
}

function statusApiValue(status: PersonStatus) {
  return status === "Out of Office" ? "on_leave" : status === "Do Not Disturb" ? "unavailable" : status === "Sick" ? "sick" : "active";
}

function ticketsFromApi(rows: any[], directory: Array<{ id: string; name: string; initials: string; role: string; image?: string | null }>): AssignedTicket[] {
  const personById = new Map(directory.map((person) => [person.id, person]));
  return rows.map((ticket) => {
    const requester = personById.get(ticket.requesterId);
    const assignee = personById.get(ticket.assignedToId);
    const status: IsrStatus = ticket.status === "in_progress" ? "In progress" : ticket.status === "resolved" || ticket.status === "closed" ? "Resolved" : "Open";
    return {
      id: ticket.id,
      requestor: requester?.name ?? "Lynchpin",
      requestorInitials: requester?.initials ?? "??",
      requestorImage: requester?.image,
      category: (ticket.category ?? "Admin") as IsrCategory,
      assignee: assignee?.name ?? "Unassigned",
      assigneeInitials: assignee?.initials ?? "??",
      assigneeImage: assignee?.image,
      subject: ticket.subject,
      detail: ticket.description,
      status,
      opened: ticket.createdAt ? new Date(ticket.createdAt).toLocaleDateString("en", { month: "short", day: "numeric" }) : "",
    };
  });
}

function outputFromApi(output: any): Output {
  const domain: OutputDomain = output.domain === "pillar" ? "Pillar" : output.domain === "client" ? "Client" : "Internal Ops";
  const status: OutputStatus = output.status === "completed" ? "Completed"
    : output.status === "delayed" ? "Delayed"
      : output.status === "in_progress" ? "In progress"
        : output.status === "cancelled" ? "Cancelled" : "Not started";
  const deadline = output.deadline ? new Date(output.deadline).toLocaleDateString("en", { month: "short", day: "numeric" }) : "Not set";
  return {
    id: output.id,
    source: "workstream",
    ownerConsultantId: output.ownerConsultantId,
    name: output.name,
    domain,
    domainKey: output.domain,
    alignmentId: output.portfolioId ?? output.clientProjectId ?? output.internalFunctionId ?? null,
    status,
    statusKey: output.status,
    deadline,
    deadlineValue: output.deadline ? new Date(output.deadline).toISOString().slice(0, 10) : "",
    score: output.workloadScore ?? 0,
    timeRequirementHours: output.timeRequirementHours ?? 0,
    supportingConsultantIds: output.supportingConsultantIds ?? [],
    activities: (output.activities ?? []).map((activity: any) => ({ id: activity.id, name: activity.name, done: activity.status === "completed" })),
  };
}

function monthlyOutputFromApi(output: any): Output {
  const status: OutputStatus = output.status === "completed" ? "Completed"
    : output.status === "delayed" ? "Delayed"
      : output.status === "in_progress" ? "In progress"
        : output.status === "cancelled" ? "Cancelled" : "Not started";
  const month = new Intl.DateTimeFormat("en", { month: "short", timeZone: "UTC" }).format(new Date(Date.UTC(output.year, output.month - 1, 1)));
  return {
    id: output.id,
    source: "monthly",
    ownerConsultantId: output.ownerConsultantId,
    name: output.name,
    domain: output.domain === "client" ? "Client" : output.domain === "internal_ops" ? "Internal Ops" : "Pillar",
    domainKey: output.domain,
    alignmentId: output.portfolioId ?? output.clientProjectId ?? output.internalFunctionId ?? null,
    status,
    statusKey: output.status,
    deadline: `${month} ${output.year}`,
    deadlineValue: "",
    periodYear: output.year,
    periodMonth: output.month,
    score: 0,
    timeRequirementHours: 0,
    supportingConsultantIds: output.supportingConsultantIds ?? [],
    activities: (output.activities ?? []).map((activity: any) => ({
      id: activity.id,
      name: activity.name,
      done: activity.status === "completed",
      week: activity.week,
    })),
  };
}

async function loadWorkspaceOutputs(): Promise<Output[]> {
  const [workstreamsResponse, monthlyResponse] = await Promise.all([
    fetch("/api/workstreams", { cache: "no-store" }),
    fetch("/api/monthly-outputs", { cache: "no-store" }),
  ]);
  const [workstreams, monthly] = await Promise.all([
    workstreamsResponse.ok ? workstreamsResponse.json() : Promise.resolve([]),
    monthlyResponse.ok ? monthlyResponse.json() : Promise.resolve({ items: [] }),
  ]);
  return [
    ...(Array.isArray(workstreams) ? workstreams.map(outputFromApi) : []),
    ...(Array.isArray(monthly.items) ? monthly.items.map(monthlyOutputFromApi) : []),
  ];
}

export function LynchpinWorkspace({ initialView = "dashboard", initialProfileTab = "overview", isAdmin = false }: { initialView?: WorkspaceView; initialProfileTab?: ProfileTab; isAdmin?: boolean } = {}) {
  const [person, setPerson] = useState<Person>(seedPerson);
  const [view, setView] = useState<WorkspaceView>(initialView);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<Person | null>(null);
  const [profileTab, setProfileTab] = useState<ProfileTab>(initialProfileTab);
  const [outputs, setOutputs] = useState<Output[]>([]);
  const [tickets, setTickets] = useState<AssignedTicket[]>([]);
  const [leaveRequests, setLeaveRequests] = useState<LeaveRequest[]>([]);
  const [leaveBalances, setLeaveBalances] = useState<Array<{ leaveType: string; year: number; entitledDays: number; usedDays: number }>>([]);
  const [openOutputs, setOpenOutputs] = useState<string[]>([]);
  const [sheet, setSheet] = useState<SheetType | null>(null);
  const [toast, setToast] = useState("");
  const [profileLoading, setProfileLoading] = useState(true);
  const [profileError, setProfileError] = useState(false);
  const [profileHydrated, setProfileHydrated] = useState(false);
  const [profileSaving, setProfileSaving] = useState(false);
  const [skillName, setSkillName] = useState("");
  const [skillLevel, setSkillLevel] = useState(3);
  const [expertiseName, setExpertiseName] = useState("");
  const [form, setForm] = useState({
    name: seedPerson.name,
    title: seedPerson.title,
    pillar: seedPerson.pillar,
    capacity: String(seedPerson.capacity),
    bio: seedPerson.bio,
  });

  const toastTimer = useRef<number | null>(null);
  const sheetTrigger = useRef<HTMLButtonElement | null>(null);
  const savedProfileSignature = useRef("");

  const refreshOutputs = useCallback(async () => {
    try {
      setOutputs(await loadWorkspaceOutputs());
    } catch {
      showToast("Your outputs could not be refreshed");
    }
  }, []);

  const totalActivities = useMemo(() => outputs.reduce((total, output) => total + output.activities.length, 0), [outputs]);
  const doneActivities = useMemo(
    () => outputs.reduce((total, output) => total + output.activities.filter((activity) => activity.done).length, 0),
    [outputs]
  );

  useEffect(() => {
    let cancelled = false;
    async function loadWorkspace() {
      try {
        const [profileResponse, workspaceOutputs, balancesResponse, leaveRequestsResponse] = await Promise.all([
          fetch("/api/consultants/me", { cache: "no-store" }),
          loadWorkspaceOutputs(),
          fetch("/api/leave/balances", { cache: "no-store" }),
          fetch("/api/leave", { cache: "no-store" }),
        ]);
        if (!profileResponse.ok) throw new Error("Could not load your consultant profile");
        const profile = await profileResponse.json();
        const nextPerson = personFromApi(profile);
        if (cancelled) return;
        savedProfileSignature.current = JSON.stringify(profilePatchPayload(nextPerson));
        setPerson(nextPerson);
        setForm({
          name: nextPerson.name,
          title: nextPerson.title,
          pillar: nextPerson.pillar,
          capacity: String(nextPerson.capacity),
          bio: nextPerson.bio,
        });
        if (!cancelled) setOutputs(workspaceOutputs);
        if (balancesResponse.ok) {
          const rows = await balancesResponse.json();
          if (!cancelled) setLeaveBalances(rows);
        }
        if (leaveRequestsResponse.ok) {
          const rows = await leaveRequestsResponse.json();
          if (!cancelled) setLeaveRequests(rows);
        }
        const [directoryResponse, ticketResponse] = await Promise.all([
          fetch("/api/consultants/directory", { cache: "no-store" }),
          fetch("/api/isr", { cache: "no-store" }),
        ]);
        if (directoryResponse.ok && ticketResponse.ok) {
          const [directory, ticketRows] = await Promise.all([directoryResponse.json(), ticketResponse.json()]);
          if (!cancelled) setTickets(ticketsFromApi(ticketRows.filter((item: any) => item.assignedToId === profile.id), directory));
        }
        setProfileHydrated(true);
      } catch {
        if (!cancelled) setProfileError(true);
      } finally {
        if (!cancelled) setProfileLoading(false);
      }
    }
    void loadWorkspace();
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    if (!profileHydrated) return;
    const payload = profilePatchPayload(person);
    const signature = JSON.stringify(payload);
    if (signature === savedProfileSignature.current) return;
    const timer = window.setTimeout(async () => {
      try {
        const response = await fetch("/api/consultants/me", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        if (!response.ok) throw new Error("Profile changes could not be saved");
        savedProfileSignature.current = signature;
      } catch {
        showToast("Profile changes could not be saved");
      }
    }, 500);
    return () => window.clearTimeout(timer);
  }, [person, profileHydrated]);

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
      name: person.name,
      title: person.title,
      pillar: person.pillar,
      capacity: String(person.capacity),
      bio: person.bio,
    });
    setEditing(true);
  }

  async function changeStatus(status: PersonStatus) {
    if (status === person.status) return;
    const previous = person.status;
    setPerson((current) => ({ ...current, status }));
    try {
      const response = await fetch("/api/consultants/me", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status: statusApiValue(status) }) });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error ?? "Status could not be saved.");
      const persistedStatus = personFromApi(result).status;
      setPerson((current) => ({ ...current, status: persistedStatus }));
      showToast(`Status set to ${status}`);
    } catch {
      setPerson((current) => ({ ...current, status: previous }));
      showToast("Status could not be saved");
    }
  }

  async function saveEdit() {
    const capacity = Number(form.capacity);
    const nextPerson = {
      ...person,
      name: form.name.trim() || person.name,
      title: form.title.trim() || person.title,
      pillar: form.pillar,
      capacity: Number.isFinite(capacity) && capacity > 0 ? capacity : person.capacity,
      bio: form.bio.trim(),
    };

    const previousSignature = savedProfileSignature.current;
    savedProfileSignature.current = JSON.stringify(profilePatchPayload(nextPerson));
    setPerson(nextPerson);
    setProfileSaving(true);
    try {
      const response = await fetch("/api/consultants/me", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(profilePatchPayload(nextPerson)),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error ?? "Profile changes could not be saved");
      const savedPerson = personFromApi(result);
      savedProfileSignature.current = JSON.stringify(profilePatchPayload(savedPerson));
      setPerson(savedPerson);
      setForm({ name: savedPerson.name, title: savedPerson.title, pillar: savedPerson.pillar, capacity: String(savedPerson.capacity), bio: savedPerson.bio });
      setDraft(null);
      setEditing(false);
      showToast("Profile updated");
    } catch {
      savedProfileSignature.current = previousSignature;
      setPerson(person);
      showToast("Profile changes could not be saved");
    } finally {
      setProfileSaving(false);
    }
  }

  async function updatePhotoUrl(photoUrl?: string) {
    const previousPhotoUrl = person.photoUrl;
    setPerson((current) => {
      const nextPerson = { ...current, photoUrl };
      return nextPerson;
    });
    try {
      const response = await fetch("/api/consultants/me", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ image: photoUrl ?? null }),
      });
      if (!response.ok) throw new Error("Profile picture could not be saved");
      showToast(photoUrl ? "Profile picture saved" : "Profile picture removed");
    } catch {
      setPerson((current) => current.photoUrl === photoUrl ? { ...current, photoUrl: previousPhotoUrl } : current);
      showToast("Profile picture could not be saved");
    }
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

    void (async () => {
      try {
        const bitmap = await createImageBitmap(file);
        const scale = Math.min(1, 256 / Math.max(bitmap.width, bitmap.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(bitmap.width * scale));
        canvas.height = Math.max(1, Math.round(bitmap.height * scale));
        const context = canvas.getContext("2d");
        if (!context) throw new Error("Could not prepare that image");
        context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
        bitmap.close();
        await updatePhotoUrl(canvas.toDataURL("image/jpeg", 0.82));
      } catch {
        showToast("Could not prepare that image");
      }
    })();
  }

  function removePhoto() {
    void updatePhotoUrl(undefined);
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

  async function toggleActivity(outputId: string, activityId: string) {
    const output = outputs.find((item) => item.id === outputId);
    const activity = output?.activities.find((item) => item.id === activityId);
    if (!output || !activity) return;
    const path = output.source === "monthly"
      ? `/api/monthly-outputs/${outputId}/activities/${activityId}`
      : `/api/workstreams/${outputId}/activities/${activityId}`;
    const response = await fetch(path, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: activity.done ? "in_progress" : "completed" }),
    });
    if (!response.ok) {
      showToast("You can only update activities assigned to you");
      return;
    }
    setOutputs((current) => current.map((item) => item.id === outputId
      ? { ...item, activities: item.activities.map((entry) => entry.id === activityId ? { ...entry, done: !entry.done } : entry) }
      : item));
  }

  function openSheet(nextSheet: SheetType, trigger: HTMLButtonElement | null) {
    sheetTrigger.current = trigger;
    setSheet(nextSheet);
  }

  function closeSheet() {
    setSheet(null);
    window.setTimeout(() => sheetTrigger.current?.focus(), 0);
  }

  function submitSheet(message: string, leaveRequest?: LeaveRequest) {
    if (leaveRequest) setLeaveRequests((current) => [leaveRequest, ...current.filter((item) => item.id !== leaveRequest.id)]);
    closeSheet();
    showToast(message);
  }

  async function resubmitLeaveRequest(id: string, values: LeaveResubmission) {
    try {
      const response = await fetch(`/api/leave/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "resubmit", ...values }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) {
        showToast(result.error ?? "Out of Office request could not be resubmitted");
        return false;
      }
      setLeaveRequests((current) => current.map((item) => item.id === id ? result : item));
      showToast("Out of Office request resubmitted to your manager");
      return true;
    } catch {
      showToast("Connection error. Try again.");
      return false;
    }
  }

  if (profileLoading) {
    return <main className="grid min-h-screen place-items-center bg-[var(--bg)] p-6 text-sm text-[var(--ink-soft)]">Loading your DISAS profile…</main>;
  }
  if (profileError) {
    return <main className="grid min-h-screen place-items-center bg-[var(--bg)] p-6 text-center text-sm text-[var(--ink-soft)]">Your profile could not be loaded. Check the database connection, then reload.</main>;
  }

  return (
    <main className="min-h-screen bg-[var(--bg)] text-[var(--ink)]">
      <TopWorkspaceNav person={person} view={view} goView={goView} isAdmin={isAdmin} onStatusChange={changeStatus} />

      {view === "dashboard" ? (
        <DashboardView
          person={person}
          outputs={outputs}
          tickets={tickets}
          leaveRequests={leaveRequests}
          leaveBalances={leaveBalances}
          openOutputs={openOutputs}
          totalActivities={totalActivities}
          doneActivities={doneActivities}
          goProfile={() => goView("profile")}
          openSheet={openSheet}
          resubmitLeaveRequest={resubmitLeaveRequest}
          toggleOutput={toggleOutput}
          toggleActivity={toggleActivity}
        />
      ) : (
        <ProfileView
          person={person}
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
          profileSaving={profileSaving}
          onOutputsChanged={refreshOutputs}
        />
      )}

      {sheet ? (
        <ActionSheet
          sheet={sheet}
          requestorId={person.id ?? ""}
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
  isAdmin,
  onStatusChange,
}: {
  person: Person;
  view: WorkspaceView;
  goView: (view: WorkspaceView) => void;
  isAdmin: boolean;
  onStatusChange: (status: PersonStatus) => Promise<void>;
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [statusOpen, setStatusOpen] = useState(false);
  const [pulseStatus, setPulseStatus] = useState<PersonStatus | null>(null);
  const [signingOut, setSigningOut] = useState(false);
  const [statusSaving, setStatusSaving] = useState(false);
  const [signOutError, setSignOutError] = useState("");
  const statusStyles: Record<PersonStatus, string> = {
    Active: "border-emerald-200 bg-emerald-50 text-emerald-800",
    "Out of Office": "border-neutral-300 bg-neutral-100 text-neutral-700",
    "Do Not Disturb": "border-red-200 bg-red-50 text-red-800",
    Sick: "border-blue-200 bg-blue-50 text-blue-800",
  };
  const statusEmojis: Record<PersonStatus, string> = { Active: "🟢", "Out of Office": "🌙", "Do Not Disturb": "🔕", Sick: "🤒" };
  async function selectStatus(status: PersonStatus) {
    setStatusSaving(true);
    setStatusOpen(false);
    setPulseStatus(status);
    window.setTimeout(() => setPulseStatus(null), 850);
    await onStatusChange(status);
    setStatusSaving(false);
  }
  async function logout() {
    setSigningOut(true);
    setSignOutError("");
    try { await signOut({ redirectTo: "/login" }); }
    catch { setSigningOut(false); setSignOutError("Could not sign out. Please try again."); }
  }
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
        <div className="relative">
          <button type="button" disabled={statusSaving} onClick={() => { setStatusOpen((open) => !open); setMenuOpen(false); }} aria-expanded={statusOpen} className={`inline-flex items-center gap-2 rounded-full border px-3 py-2 text-xs font-semibold transition disabled:opacity-60 ${statusStyles[person.status]}`}><span className={pulseStatus === person.status ? "inline-block animate-bounce" : "inline-block"}>{statusEmojis[person.status]}</span><span className="hidden sm:inline">{person.status}</span><ChevronRight className={`size-3 rotate-90 transition-transform ${statusOpen ? "rotate-[270deg]" : ""}`} /></button>
          {statusOpen ? <div className="absolute right-0 top-12 z-40 w-56 rounded-xl border border-[var(--rule)] bg-[var(--panel)] p-1.5 shadow-xl">{statusOptions.map((status) => <button key={status} type="button" onClick={() => void selectStatus(status)} className={`flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm hover:bg-[var(--panel-2)] ${status === person.status ? "font-semibold" : ""}`}><span className={pulseStatus === status ? "animate-bounce" : ""}>{statusEmojis[status]}</span>{status}<span className="ml-auto text-xs text-[var(--ink-faint)]">{status === "Active" ? "Available" : status === "Out of Office" ? "Away" : status === "Do Not Disturb" ? "Mute alerts" : "Unwell"}</span></button>)}</div> : null}
        </div>
        <NotificationBell />
        <div className="relative">
          <button type="button" onClick={() => { setMenuOpen((open) => !open); setStatusOpen(false); }} aria-label="Open account menu" aria-expanded={menuOpen} className="flex size-10 items-center justify-center rounded-lg border border-[var(--rule)] bg-[var(--panel)] hover:bg-[var(--panel-2)]"><Settings className="size-4" /></button>
          {menuOpen ? <div className="absolute right-0 top-12 z-40 w-56 rounded-xl border border-[var(--rule)] bg-[var(--panel)] p-1.5 shadow-xl"><Link href="/gendashboard" onClick={() => setMenuOpen(false)} className="block rounded-lg px-3 py-2 text-sm hover:bg-[var(--panel-2)]">General dashboard</Link>{isAdmin ? <Link href="/dashboard" onClick={() => setMenuOpen(false)} className="block rounded-lg px-3 py-2 text-sm hover:bg-[var(--panel-2)]">Admin dashboard</Link> : null}<button type="button" onClick={() => void logout()} disabled={signingOut} className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm text-red-700 hover:bg-red-50 disabled:opacity-50"><LogOut className="size-4" />{signingOut ? "Signing out…" : "Log out"}</button>{signOutError ? <p role="alert" className="px-3 py-2 text-xs text-red-700">{signOutError}</p> : null}</div> : null}
        </div>
      </div>
    </header>
  );
}

function DashboardView({
  person,
  outputs,
  tickets,
  leaveRequests,
  leaveBalances,
  openOutputs,
  totalActivities,
  doneActivities,
  goProfile,
  openSheet,
  resubmitLeaveRequest,
  toggleOutput,
  toggleActivity,
}: {
  person: Person;
  outputs: Output[];
  tickets: AssignedTicket[];
  leaveRequests: LeaveRequest[];
  leaveBalances: Array<{ leaveType: string; year: number; entitledDays: number; usedDays: number }>;
  openOutputs: string[];
  totalActivities: number;
  doneActivities: number;
  goProfile: () => void;
  openSheet: (sheet: SheetType, trigger: HTMLButtonElement | null) => void;
  resubmitLeaveRequest: (id: string, values: LeaveResubmission) => Promise<boolean>;
  toggleOutput: (outputId: string) => void;
  toggleActivity: (outputId: string, activityId: string) => void;
}) {
  const activeOutputs = outputs.filter((output) => output.status !== "Completed").length;
  const workloadScore = outputs.reduce((total, output) => total + output.score, 0);
  const loadLabel = workloadScore <= 8 ? "Low load" : workloadScore <= 20 ? "Balanced" : workloadScore <= 32 ? "High load" : "Overwhelmed";
  const annualLeave = leaveBalances.find((balance) => balance.leaveType === "annual" && balance.year === new Date().getFullYear());
  const upcomingOutputs = outputs.filter((output) => output.source === "workstream" && output.deadline !== "Not set" && output.status !== "Completed").slice(0, 4);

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
            Request Out of Office
          </button>
        </div>
      </section>

      <section className="grid gap-[14px] min-[800px]:grid-cols-[1.3fr_1fr_1fr]">
        <StatCard>
          <div className="flex items-center gap-4">
            <Ring value={Math.min(workloadScore, 40)} max={40} />
            <div>
              <p className="text-sm font-semibold text-[var(--orange)]">{loadLabel}</p>
              <p className="mt-1 text-xs leading-5 text-[var(--ink-soft)]">Workload score from {outputs.length} assigned outputs and {totalActivities} activities</p>
            </div>
          </div>
        </StatCard>
        <StatCard>
          <p className="font-mono text-3xl font-semibold">{activeOutputs}</p>
          <p className="mt-1 text-sm font-medium">Active outputs</p>
          <p className="text-xs text-[var(--ink-soft)]">{doneActivities} activities completed</p>
        </StatCard>
        <StatCard>
          <p className="font-mono text-3xl font-semibold">{annualLeave?.usedDays ?? 0} / {annualLeave?.entitledDays ?? 0}</p>
          <p className="mt-1 text-sm font-medium">Annual days used</p>
          <p className="text-xs text-[var(--teal)]">{annualLeave ? `Balance year ${annualLeave.year}` : "No annual balance recorded"}</p>
        </StatCard>
      </section>

      <section className="rounded-[12px] border border-[var(--rule)] bg-[var(--panel)] p-[18px] shadow-[var(--shadow)]">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="text-lg font-semibold">Upcoming output deadlines</h2>
            <p className="text-sm text-[var(--ink-soft)]">Deadlines from your assigned work</p>
          </div>
          <p className="text-xs font-medium text-[var(--ink-soft)]">{doneActivities}/{totalActivities} activities checked</p>
        </div>
        <div className="mt-4 divide-y divide-[var(--rule)]">
          {upcomingOutputs.length ? upcomingOutputs.map((output) => (
            <div key={output.id} className="flex items-center justify-between gap-4 py-3 text-sm">
              <span className="font-medium">{output.name}</span>
              <span className="shrink-0 text-[var(--ink-soft)]">{output.deadline}</span>
            </div>
          )) : <p className="py-3 text-sm text-[var(--ink-soft)]">No active outputs with deadlines are assigned to you.</p>}
        </div>
      </section>

      <AssignedTicketsPanel tickets={tickets} />

      <section className="grid gap-5 min-[900px]:grid-cols-[1fr_340px]">
        <OutputsAccordion outputs={outputs} openOutputs={openOutputs} toggleOutput={toggleOutput} toggleActivity={toggleActivity} />
        <DashboardSidebar
          openSheet={openSheet}
          leaveBalances={leaveBalances}
          leaveRequests={leaveRequests}
          resubmitLeaveRequest={resubmitLeaveRequest}
        />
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
  const [selectedWeek, setSelectedWeek] = useState<Record<string, number>>({});

  return (
    <section>
      <div className="mb-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div><h2 className="text-lg font-semibold">Outputs and weekly plan</h2><p className="text-sm text-[var(--ink-soft)]">Monthly deliverables and activities sync from your profile.</p></div>
          <GoogleCalendarConnection />
        </div>
      </div>
      <div className="space-y-2.5">
        {outputs.map((output) => {
          const isOpen = openOutputs.includes(output.id);
          const week = selectedWeek[output.id] ?? currentEastAfricaWeek();
          const visibleActivities = output.source === "monthly"
            ? output.activities.filter((activity) => activity.week === week)
            : output.activities;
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
                  {output.source === "monthly" ? <div className="mb-3 flex flex-wrap gap-2" role="tablist" aria-label={`Weeks for ${output.name}`}>
                    {[1, 2, 3, 4].map((weekNumber) => <button key={weekNumber} type="button" role="tab" aria-selected={week === weekNumber} onClick={() => setSelectedWeek((current) => ({ ...current, [output.id]: weekNumber }))} className={`rounded-md px-3 py-1.5 text-xs font-medium ${week === weekNumber ? "bg-dd-black text-white" : "border border-[var(--rule)] bg-[var(--panel)] text-[var(--ink-soft)]"}`}>Week {weekNumber}</button>)}
                  </div> : null}
                  <div className="space-y-2 rounded-[8px] border border-[var(--rule)] bg-[var(--panel)] p-3">
                    {visibleActivities.map((activity) => (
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
                    {!visibleActivities.length ? <p className="text-sm text-[var(--ink-soft)]">No activities have been added{output.source === "monthly" ? ` for Week ${week}` : ""} yet. Add them in Profile → Outputs.</p> : null}
                  </div>
                  {output.source === "monthly" && output.periodYear && output.periodMonth ? <GoogleCalendarWeek year={output.periodYear} month={output.periodMonth} week={week} /> : null}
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
                <span className="flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-full bg-dd-orange font-mono text-xs font-bold text-neutral-950">
                  {ticket.requestorImage ? <img src={ticket.requestorImage} alt="" className="size-full object-cover" /> : ticket.requestorInitials}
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

function DashboardSidebar({ openSheet, leaveBalances, leaveRequests, resubmitLeaveRequest }: {
  openSheet: (sheet: SheetType, trigger: HTMLButtonElement | null) => void;
  leaveBalances: Array<{ leaveType: string; year: number; entitledDays: number; usedDays: number }>;
  leaveRequests: LeaveRequest[];
  resubmitLeaveRequest: (id: string, values: LeaveResubmission) => Promise<boolean>;
}) {
  const currentYear = new Date().getFullYear();
  const currentBalances = leaveBalances.filter((balance) => balance.year === currentYear);
  return (
    <aside className="space-y-4">
      <section className="rounded-[12px] border border-[var(--rule)] bg-[var(--panel)] p-[18px] shadow-[var(--shadow)]">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-[var(--ink-soft)]">Out of Office & availability</h2>
        <div className="mt-4 space-y-3">
          {["annual", "sick", "study"].map((leaveType) => {
            const balance = currentBalances.find((item) => item.leaveType === leaveType);
            return <BalanceRow key={leaveType} label={leaveType[0].toUpperCase() + leaveType.slice(1)} used={balance?.usedDays ?? 0} total={balance?.entitledDays ?? 0} />;
          })}
        </div>
        {!currentBalances.length ? <p className="mt-3 text-xs text-[var(--ink-faint)]">No Out of Office balances are set for {currentYear}.</p> : null}
      </section>

      <section className="rounded-[12px] border border-[var(--rule)] bg-[var(--panel)] p-[18px] shadow-[var(--shadow)]">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-[var(--ink-soft)]">Quick actions</h2>
        <div className="mt-3 space-y-2">
          <ActionButton icon={CalendarDays} label="Request Out of Office" onClick={(event) => openSheet("leave", event.currentTarget)} />
          <ActionButton icon={Laptop} label="Raise ISR ticket" onClick={(event) => openSheet("isr", event.currentTarget)} />
          <ActionButton icon={BriefcaseBusiness} label="Logistics, travel or field request" onClick={(event) => openSheet("operational", event.currentTarget)} />
        </div>
      </section>

      <section className="rounded-[12px] border border-[var(--rule)] bg-[var(--panel)] p-[18px] shadow-[var(--shadow)]">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-[var(--ink-soft)]">Your Out of Office requests</h2>
        <div className="mt-3 space-y-3">
          {leaveRequests.length ? leaveRequests.slice(0, 4).map((request) => (
            <LeaveRequestCard key={request.id} request={request} onResubmit={resubmitLeaveRequest} />
          )) : <p className="text-xs text-[var(--ink-faint)]">You have not requested time away.</p>}
        </div>
      </section>

    </aside>
  );
}

function LeaveRequestCard({ request, onResubmit }: {
  request: LeaveRequest;
  onResubmit: (id: string, values: LeaveResubmission) => Promise<boolean>;
}) {
  const [leaveType, setLeaveType] = useState(request.leaveType);
  const [startDate, setStartDate] = useState(dateInputValue(request.startDate));
  const [endDate, setEndDate] = useState(dateInputValue(request.endDate));
  const [supportNote, setSupportNote] = useState(request.workloadSupportNote ?? "");
  const [saving, setSaving] = useState(false);
  const statusLabel = request.status.replaceAll("_", " ");

  async function submitAdjustment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    await onResubmit(request.id, {
      leaveType,
      startDate,
      endDate,
      workloadSupportNote: supportNote || null,
    });
    setSaving(false);
  }

  return (
    <article className="rounded-lg border border-[var(--rule)] bg-[var(--panel-2)] p-3">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-semibold capitalize">{request.leaveType.replaceAll("_", " ")}</p>
          <p className="mt-1 text-xs text-[var(--ink-soft)]">{displayDate(request.startDate)} – {displayDate(request.endDate)}</p>
        </div>
        <span className="rounded-full border border-[var(--rule)] px-2 py-1 text-[10px] font-semibold capitalize text-[var(--ink-soft)]">{statusLabel}</span>
      </div>
      {request.status === "adjustment_requested" ? (
        <form onSubmit={submitAdjustment} className="mt-3 space-y-2 border-t border-[var(--rule)] pt-3">
          {request.managerNote ? <p className="text-xs leading-5 text-[var(--ink-soft)]">Manager note: {request.managerNote}</p> : null}
          <label className="block text-xs font-medium text-[var(--ink-soft)]">
            Type
            <select value={leaveType} onChange={(event) => setLeaveType(event.target.value)} className="field-input mt-1">
              <option value="annual">Annual</option>
              <option value="sick">Sick</option>
              <option value="compassionate">Compassionate</option>
              <option value="study">Study</option>
              <option value="unpaid">Unpaid</option>
              <option value="off_day">Off-day</option>
              <option value="other">Other</option>
            </select>
          </label>
          <div className="grid grid-cols-2 gap-2">
            <label className="block text-xs font-medium text-[var(--ink-soft)]">
              Start
              <input required type="date" value={startDate} onChange={(event) => setStartDate(event.target.value)} className="field-input mt-1" />
            </label>
            <label className="block text-xs font-medium text-[var(--ink-soft)]">
              End
              <input required type="date" value={endDate} onChange={(event) => setEndDate(event.target.value)} className="field-input mt-1" />
            </label>
          </div>
          <label className="block text-xs font-medium text-[var(--ink-soft)]">
            Coverage note
            <textarea rows={2} value={supportNote} onChange={(event) => setSupportNote(event.target.value)} className="field-input mt-1" />
          </label>
          <button type="submit" disabled={saving || !startDate || !endDate || endDate < startDate} className="w-full rounded-md bg-dd-black px-3 py-2 text-xs font-semibold text-white transition hover:bg-dd-red disabled:cursor-not-allowed disabled:opacity-50">
            {saving ? "Resubmitting…" : "Resubmit for approval"}
          </button>
        </form>
      ) : null}
    </article>
  );
}

function ProfileView({
  person,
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
  profileSaving,
  onOutputsChanged,
}: {
  person: Person;
  editing: boolean;
  tab: ProfileTab;
  form: { name: string; title: string; pillar: string; capacity: string; bio: string };
  skillName: string;
  skillLevel: number;
  expertiseName: string;
  setTab: (tab: ProfileTab) => void;
  setForm: React.Dispatch<React.SetStateAction<{ name: string; title: string; pillar: string; capacity: string; bio: string }>>;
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
  profileSaving: boolean;
  onOutputsChanged: () => Promise<void>;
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
              <button type="button" onClick={() => void saveEdit()} disabled={profileSaving} className="inline-flex items-center gap-2 rounded-lg bg-dd-black px-3 py-2 text-sm font-medium text-white transition hover:bg-dd-red disabled:cursor-wait disabled:opacity-60">
                <Save className="size-4" aria-hidden="true" />
                {profileSaving ? "Saving…" : "Save changes"}
              </button>
              <button type="button" onClick={cancelEdit} className="inline-flex items-center gap-2 rounded-lg border border-neutral-200 px-3 py-2 text-sm font-medium transition hover:bg-neutral-50">
                <X className="size-4" aria-hidden="true" />
                Cancel
              </button>
            </div>
          ) : null}
          <div className="flex flex-wrap items-center gap-2">
            {editing ? null : <button type="button" onClick={startEdit} className="inline-flex items-center gap-2 rounded-lg bg-dd-black px-3 py-2 text-sm font-medium text-white transition hover:bg-dd-red"><Pencil className="size-4" aria-hidden="true" />Edit profile</button>}
          </div>
        </div>
      </section>

      <section className="grid gap-5 min-[860px]:grid-cols-[300px_1fr]">
        <aside className="space-y-4">
          <section className="rounded-xl border border-neutral-200 bg-white p-4">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-neutral-500">Details</h2>
            <div className="mt-4 space-y-3">
              <DetailRow label="Name" editing={editing}>
                {editing ? <input value={form.name} onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))} className="profile-detail-input" /> : person.name}
              </DetailRow>
              <DetailRow label="Job title">
                {editing ? (
                  <input
                    value={form.title}
                    onChange={(event) => setForm((current) => ({ ...current, title: event.target.value }))}
                    className="profile-detail-input"
                  />
                ) : (
                  person.title
                )}
              </DetailRow>
              <DetailRow label="Organisational alignment" editing={editing}>
                {editing ? (
                  <select
                    value={form.pillar}
                    onChange={(event) => setForm((current) => ({ ...current, pillar: event.target.value }))}
                    className="profile-detail-input"
                  >
                    {pillarOptions.map((pillar) => (
                      <option key={pillar}>{pillar}</option>
                    ))}
                  </select>
                ) : (
                  person.pillar
                )}
              </DetailRow>
              <DetailRow label="Weekly capacity" editing={editing}>
                {editing ? (
                  <input
                    type="number"
                    value={form.capacity}
                    onChange={(event) => setForm((current) => ({ ...current, capacity: event.target.value }))}
                    className="profile-detail-input"
                  />
                ) : (
                  `${person.capacity}h`
                )}
              </DetailRow>
              <DetailRow label="Email" editing={editing}>{person.email}</DetailRow>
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
              person.id ? <MonthlyOutputsPanel consultantId={person.id} onOutputsChanged={onOutputsChanged} /> : <p className="text-sm text-neutral-500">Your consultant profile is still loading.</p>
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
  form: { name: string; title: string; pillar: string; capacity: string; bio: string };
  setForm: React.Dispatch<React.SetStateAction<{ name: string; title: string; pillar: string; capacity: string; bio: string }>>;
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

function OutputsTable({ outputs, consultantId, canManageOutputs, onSaved }: { outputs: Output[]; consultantId: string; canManageOutputs: boolean; onSaved: () => Promise<void> }) {
  const [options, setOptions] = useState<AlignmentOptions | null>(null);
  const [workItemOptions, setWorkItemOptions] = useState<WorkItemOption[]>([]);
  const [people, setPeople] = useState<Array<{ id: string; name: string; initials: string; role: string }>>([]);
  const [selectedWorkItemId, setSelectedWorkItemId] = useState("");
  const [form, setForm] = useState<{
    id?: string;
    name: string;
    domain: "pillar" | "client" | "internal_ops";
    alignmentId: string;
    status: Output["statusKey"];
    deadline: string;
    ownerConsultantId: string;
    supportingConsultantIds: string[];
  } | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      fetch("/api/alignment", { cache: "no-store" }),
      fetch("/api/work-item-options", { cache: "no-store" }),
      fetch("/api/consultants/directory", { cache: "no-store" }),
    ])
      .then(async ([alignmentResponse, workItemsResponse, peopleResponse]) => {
        if (!alignmentResponse.ok || !workItemsResponse.ok || !peopleResponse.ok) throw new Error("Could not load output choices");
        return Promise.all([alignmentResponse.json(), workItemsResponse.json(), peopleResponse.json()]);
      })
      .then(([alignment, workItems, directory]) => {
        if (!cancelled) {
          setOptions(alignment);
          setWorkItemOptions(workItems);
          setPeople(directory);
        }
      })
      .catch(() => { if (!cancelled) setError("Alignment options could not be loaded."); });
    return () => { cancelled = true; };
  }, []);

  const choices = useMemo(() => {
    if (!options || !form) return [];
    if (form.domain === "pillar") {
      const pillarNames = new Map(options.pillars.map((item) => [item.id, item.name]));
      return options.portfolios.map((item) => {
        const pillarName = pillarNames.get(item.pillarId) ?? "Strategic home";
        return { id: item.id, label: pillarName === "Strategic Homes" ? item.name : `${pillarName} · ${item.name}` };
      });
    }
    if (form.domain === "client") {
      const clientNames = new Map(options.clients.map((item) => [item.id, item.name]));
      return options.clientProjects.map((item) => {
        const clientName = clientNames.get(item.clientId) ?? "Partner / client";
        return { id: item.id, label: item.name === "General" ? clientName : `${clientName} · ${item.name}` };
      });
    }
    return options.internalFunctions.map((item) => ({ id: item.id, label: item.name }));
  }, [options, form?.domain]);

  const alignmentLabels = useMemo(() => {
    const labels = new Map<string, string>();
    if (!options) return labels;
    const pillars = new Map(options.pillars.map((item) => [item.id, item.name]));
    const clients = new Map(options.clients.map((item) => [item.id, item.name]));
    for (const output of outputs) {
      if (!output.alignmentId) continue;
      if (output.domainKey === "pillar") {
        const portfolio = options.portfolios.find((item) => item.id === output.alignmentId);
        if (portfolio) {
          const pillarName = pillars.get(portfolio.pillarId) ?? "Strategic home";
          labels.set(output.id, pillarName === "Strategic Homes" ? portfolio.name : `${pillarName} · ${portfolio.name}`);
        }
      } else if (output.domainKey === "client") {
        const project = options.clientProjects.find((item) => item.id === output.alignmentId);
        if (project) {
          const clientName = clients.get(project.clientId) ?? "Partner / client";
          labels.set(output.id, project.name === "General" ? clientName : `${clientName} · ${project.name}`);
        }
      } else {
        const internalFunction = options.internalFunctions.find((item) => item.id === output.alignmentId);
        if (internalFunction) labels.set(output.id, internalFunction.name);
      }
    }
    return labels;
  }, [options, outputs]);

  function startNew() {
    setError("");
    setSelectedWorkItemId("");
    setForm({ id: undefined, name: "", domain: "pillar", alignmentId: "", status: "not_started", deadline: "", ownerConsultantId: consultantId, supportingConsultantIds: [] });
  }

  function startEdit(output: Output) {
    setError("");
    setSelectedWorkItemId(workItemOptions.find((option) => option.name === output.name)?.id ?? "custom");
    setForm({
      id: output.id,
      name: output.name,
      domain: output.domainKey,
      alignmentId: output.alignmentId ?? "",
      status: output.statusKey,
      deadline: output.deadlineValue,
      ownerConsultantId: output.ownerConsultantId,
      supportingConsultantIds: output.supportingConsultantIds ?? [],
    });
  }

  async function saveOutput(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!form) return;
    if (!form.alignmentId) {
      setError("Choose the strategic home, partner/client project, or internal function for this output.");
      return;
    }
    if (!form.name.trim()) {
      setError("Choose a work item or enter a custom output name.");
      return;
    }
    setSaving(true);
    setError("");
    const alignmentKey = form.domain === "pillar" ? "portfolioId" : form.domain === "client" ? "clientProjectId" : "internalFunctionId";
    const body = {
      name: form.name.trim(),
      domain: form.domain,
      [alignmentKey]: form.alignmentId,
      status: form.status,
      ownerConsultantId: form.ownerConsultantId || consultantId,
      ...(form.deadline ? { deadline: form.deadline } : form.id ? { deadline: null } : {}),
    };
    try {
      const response = await fetch(form.id ? `/api/workstreams/${form.id}` : "/api/workstreams", {
        method: form.id ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error ?? "The output could not be saved.");
      const supportingResponse = await fetch(`/api/workstreams/${form.id ?? result.id}/supporting`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ consultantIds: form.supportingConsultantIds }),
      });
      const supportingResult = await supportingResponse.json().catch(() => ({}));
      if (!supportingResponse.ok) throw new Error(supportingResult.error ?? "Supporting people could not be saved.");
      await onSaved();
      setForm(null);
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "The output could not be saved.");
    } finally {
      setSaving(false);
    }
  }

  const domainLabel = form?.domain === "pillar" ? "Strategic home / workstream"
    : form?.domain === "client" ? "Partner / client project"
      : "Internal function";

  return (
    <div id="profile-panel-outputs" role="tabpanel" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">My outputs</h2>
          <p className="mt-1 text-sm text-neutral-500">Choose a work item, then link it to the strategic home, partner/client, or internal function it belongs to.</p>
        </div>
        <button type="button" onClick={startNew} className="inline-flex items-center gap-2 rounded-md bg-neutral-900 px-3 py-2 text-sm font-medium text-white hover:bg-dd-red">
          <Plus className="size-4" aria-hidden="true" /> Add output
        </button>
      </div>

      {form ? (
        <form onSubmit={saveOutput} className="grid gap-3 rounded-lg border border-neutral-200 bg-neutral-50 p-4 sm:grid-cols-2">
          <label className="block text-xs font-medium text-neutral-600 sm:col-span-2">
            Choose workstream / work item
            <select required value={selectedWorkItemId} onChange={(event) => {
              const value = event.target.value;
              setSelectedWorkItemId(value);
              if (value !== "custom") {
                const option = workItemOptions.find((item) => item.id === value);
                setForm({ ...form, name: option?.name ?? "" });
              } else {
                setForm({ ...form, name: "" });
              }
            }} className="field-input mt-1">
              <option value="">Select an item</option>
              {Array.from(new Set(workItemOptions.map((item) => item.category))).map((category) => <optgroup key={category} label={category}>{workItemOptions.filter((item) => item.category === category).map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</optgroup>)}
              <option value="custom">Other / custom output</option>
            </select>
            {selectedWorkItemId === "custom" ? <input required minLength={2} maxLength={300} aria-label="Custom output name" placeholder="Enter custom output / work item" value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} className="field-input mt-2" /> : null}
          </label>
          <label className="block text-xs font-medium text-neutral-600">
            Work domain
            <select value={form.domain} onChange={(event) => setForm({ ...form, domain: event.target.value as typeof form.domain, alignmentId: "" })} className="field-input mt-1">
              <option value="pillar">Strategic home</option>
              <option value="client">Partner / client</option>
              <option value="internal_ops">Internal operations</option>
            </select>
          </label>
          <label className="block text-xs font-medium text-neutral-600">
            {domainLabel}
            <select required value={form.alignmentId} onChange={(event) => setForm({ ...form, alignmentId: event.target.value })} className="field-input mt-1">
              <option value="">Select an option</option>
              {choices.map((choice) => <option key={choice.id} value={choice.id}>{choice.label}</option>)}
            </select>
          </label>
          <label className="block text-xs font-medium text-neutral-600">
            Status
            <select value={form.status} onChange={(event) => setForm({ ...form, status: event.target.value as Output["statusKey"] })} className="field-input mt-1">
              <option value="not_started">Not started</option>
              <option value="in_progress">In progress</option>
              <option value="delayed">Delayed</option>
              <option value="completed">Completed</option>
              <option value="cancelled">Cancelled</option>
            </select>
          </label>
          <label className="block text-xs font-medium text-neutral-600">
            Deadline
            <input type="date" value={form.deadline} onChange={(event) => setForm({ ...form, deadline: event.target.value })} className="field-input mt-1" />
          </label>
          {canManageOutputs ? <label className="block text-xs font-medium text-neutral-600">Output owner<select required value={form.ownerConsultantId} onChange={(event) => setForm({ ...form, ownerConsultantId: event.target.value })} className="field-input mt-1"><option value="">Choose an output owner</option>{people.map((person) => <option key={person.id} value={person.id}>{person.name}</option>)}</select></label> : null}
          <label className="block text-xs font-medium text-neutral-600 sm:col-span-2">Supporting individuals<select multiple value={form.supportingConsultantIds} onChange={(event) => setForm({ ...form, supportingConsultantIds: Array.from(event.target.selectedOptions, (option) => option.value) })} className="field-input mt-1 min-h-24">{people.filter((person) => person.id !== form.ownerConsultantId).map((person) => <option key={person.id} value={person.id}>{person.name}</option>)}</select><span className="mt-1 block font-normal text-neutral-500">Selected people are added to the dependency records for this output.</span></label>
          {!choices.length && !error ? <p className="text-sm text-amber-800 sm:col-span-2">No matching alignment options exist yet. Ask an admin to configure them before adding this output.</p> : null}
          {error ? <p role="alert" className="text-sm text-red-700 sm:col-span-2">{error}</p> : null}
          <div className="flex gap-2 sm:col-span-2">
            <button type="submit" disabled={saving || !choices.length} className="rounded-md bg-dd-black px-3 py-2 text-sm font-semibold text-white hover:bg-dd-red disabled:opacity-50">{saving ? "Saving…" : "Save output"}</button>
            <button type="button" onClick={() => setForm(null)} className="rounded-md border border-neutral-300 px-3 py-2 text-sm font-medium">Cancel</button>
          </div>
        </form>
      ) : null}

      <div className="overflow-x-auto rounded-lg border border-neutral-200">
        <table className="w-full min-w-[640px] text-left text-sm">
          <thead className="bg-neutral-50 text-xs uppercase tracking-wider text-neutral-500">
            <tr>
              <th className="px-3 py-3 font-semibold">Output</th>
              <th className="px-3 py-3 font-semibold">Domain</th>
              <th className="px-3 py-3 font-semibold">Status</th>
              <th className="px-3 py-3 font-semibold">Deadline</th>
              <th className="px-3 py-3 font-semibold">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-200">
            {outputs.map((output) => (
              <tr key={output.id}>
                <td className="px-3 py-3 font-medium">{output.name}</td>
                <td className="px-3 py-3 text-neutral-600">{alignmentLabels.get(output.id) ?? output.domain}</td>
                <td className="px-3 py-3"><StatusPill status={output.status} /></td>
                <td className="px-3 py-3 text-neutral-600">{output.deadline}</td>
                <td className="px-3 py-3">
                  {output.ownerConsultantId === consultantId ? <button type="button" onClick={() => startEdit(output)} className="inline-flex items-center gap-1 text-sm font-medium text-dd-red hover:underline"><Pencil className="size-3.5" aria-hidden="true" /> Edit</button> : <span className="text-xs text-neutral-400">Assigned</span>}
                </td>
              </tr>
            ))}
            {!outputs.length ? <tr><td colSpan={5} className="px-3 py-8 text-center text-sm text-neutral-500">No outputs are linked to your profile yet.</td></tr> : null}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function RoleHistory({ person }: { person: Person }) {
  const [roles, setRoles] = useState<RoleAssignment[]>([]);
  const [draft, setDraft] = useState<{ id?: string; title: string; responsibilities: string; startDate: string; endDate: string } | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    if (!person.id) { setLoading(false); return; }
    fetch(`/api/consultants/${person.id}/roles`, { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) throw new Error("Role history could not be loaded.");
        return response.json();
      })
      .then((rows) => { if (!cancelled) setRoles(rows); })
      .catch((loadError) => { if (!cancelled) setError(loadError.message); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [person.id]);

  function startNew() {
    setError("");
    setDraft({ title: "", responsibilities: "", startDate: new Date().toISOString().slice(0, 10), endDate: "" });
  }

  function startEdit(role: RoleAssignment) {
    setError("");
    setDraft({ id: role.id, title: role.title, responsibilities: role.responsibilities ?? "", startDate: role.startDate.slice(0, 10), endDate: role.endDate?.slice(0, 10) ?? "" });
  }

  async function saveRole(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!draft || !person.id) return;
    setSaving(true);
    setError("");
    try {
      const response = await fetch(draft.id ? `/api/consultants/${person.id}/roles/${draft.id}` : `/api/consultants/${person.id}/roles`, {
        method: draft.id ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: draft.title, responsibilities: draft.responsibilities || null, startDate: draft.startDate, endDate: draft.endDate || null }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error ?? "Role history could not be saved.");
      setRoles((current) => [...current.filter((item) => item.id !== result.id), result].sort((a, b) => a.startDate.localeCompare(b.startDate)));
      setDraft(null);
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Role history could not be saved.");
    } finally {
      setSaving(false);
    }
  }

  async function deleteRole(id: string) {
    if (!person.id || !window.confirm("Delete this role history entry?")) return;
    const response = await fetch(`/api/consultants/${person.id}/roles/${id}`, { method: "DELETE" });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) { setError(result.error ?? "Role history could not be deleted."); return; }
    setRoles((current) => current.filter((item) => item.id !== id));
    setDraft(null);
  }

  return (
    <div id="profile-panel-history" role="tabpanel" className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><h2 className="text-lg font-semibold">Role history</h2><p className="mt-1 text-sm text-neutral-500">Keep your previous and current responsibilities up to date.</p></div>
        <button type="button" onClick={startNew} className="inline-flex items-center gap-2 rounded-md bg-neutral-900 px-3 py-2 text-sm font-medium text-white hover:bg-dd-red"><Plus className="size-4" aria-hidden="true" /> Add role</button>
      </div>
      {draft ? (
        <form onSubmit={saveRole} className="grid gap-3 rounded-lg border border-neutral-200 bg-neutral-50 p-4 sm:grid-cols-2">
          <label className="block text-xs font-medium text-neutral-600 sm:col-span-2">Role title<input required minLength={2} maxLength={200} value={draft.title} onChange={(event) => setDraft({ ...draft, title: event.target.value })} className="field-input mt-1" /></label>
          <label className="block text-xs font-medium text-neutral-600">Start date<input required type="date" value={draft.startDate} onChange={(event) => setDraft({ ...draft, startDate: event.target.value })} className="field-input mt-1" /></label>
          <label className="block text-xs font-medium text-neutral-600">End date<input type="date" value={draft.endDate} onChange={(event) => setDraft({ ...draft, endDate: event.target.value })} className="field-input mt-1" /></label>
          <label className="block text-xs font-medium text-neutral-600 sm:col-span-2">Responsibilities<textarea maxLength={5000} rows={3} value={draft.responsibilities} onChange={(event) => setDraft({ ...draft, responsibilities: event.target.value })} className="field-input mt-1" /></label>
          {draft.endDate && draft.endDate < draft.startDate ? <p role="alert" className="text-sm text-red-700 sm:col-span-2">End date must be on or after the start date.</p> : null}
          {error ? <p role="alert" className="text-sm text-red-700 sm:col-span-2">{error}</p> : null}
          <div className="flex gap-2 sm:col-span-2"><button disabled={saving || Boolean(draft.endDate && draft.endDate < draft.startDate)} className="rounded-md bg-dd-black px-3 py-2 text-sm font-semibold text-white hover:bg-dd-red disabled:opacity-50">{saving ? "Saving…" : "Save role"}</button><button type="button" onClick={() => setDraft(null)} className="rounded-md border border-neutral-300 px-3 py-2 text-sm font-medium">Cancel</button></div>
        </form>
      ) : null}
      {error && !draft ? <p role="alert" className="text-sm text-red-700">{error}</p> : null}
      {loading ? <p className="text-sm text-neutral-500">Loading role history…</p> : roles.length ? (
        <div className="space-y-3">
          {roles.map((role) => (
            <article key={role.id} className="rounded-lg border border-neutral-200 p-4">
              <div className="flex flex-wrap items-start justify-between gap-3"><div><h3 className="font-semibold">{role.title}</h3><p className="mt-1 text-xs text-neutral-500">{new Date(`${role.startDate.slice(0, 10)}T00:00:00Z`).toLocaleDateString("en", { month: "short", year: "numeric", timeZone: "UTC" })} – {role.endDate ? new Date(`${role.endDate.slice(0, 10)}T00:00:00Z`).toLocaleDateString("en", { month: "short", year: "numeric", timeZone: "UTC" }) : "Present"}</p></div><div className="flex gap-3"><button type="button" onClick={() => startEdit(role)} className="text-sm font-medium text-dd-red hover:underline">Edit</button><button type="button" onClick={() => void deleteRole(role.id)} className="text-sm text-neutral-500 hover:text-red-700">Delete</button></div></div>
              {role.responsibilities ? <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-neutral-600">{role.responsibilities}</p> : null}
            </article>
          ))}
        </div>
      ) : !loading ? <p className="rounded-lg border border-dashed border-neutral-300 px-4 py-8 text-center text-sm text-neutral-500">No role history has been added yet.</p> : null}
    </div>
  );
}

function ActionSheet({
  sheet,
  requestorId,
  closeSheet,
  submitSheet,
}: {
  sheet: SheetType;
  requestorId: string;
  closeSheet: () => void;
  submitSheet: (message: string, leaveRequest?: LeaveRequest) => void;
}) {
  const [ticketCategory, setTicketCategory] = useState<IsrCategory>("Pillar I");
  const [ticketAssigneeId, setTicketAssigneeId] = useState("");
  const [directory, setDirectory] = useState<Array<{ id: string; name: string; initials: string; role: string; accessRole: "admin" | "manager" | "consultant"; image?: string | null }>>([]);
  const [leaveType, setLeaveType] = useState("annual");
  const [leaveStart, setLeaveStart] = useState("");
  const [leaveEnd, setLeaveEnd] = useState("");
  const [coverNote, setCoverNote] = useState("");
  const [managerRecipientId, setManagerRecipientId] = useState("");
  const [hrRecipientId, setHrRecipientId] = useState("");
  const [subject, setSubject] = useState("");
  const [description, setDescription] = useState("");
  const [operationalType, setOperationalType] = useState("travel");
  const [operationalPurpose, setOperationalPurpose] = useState("");
  const [operationalBudget, setOperationalBudget] = useState("");
  const [operationalCurrency, setOperationalCurrency] = useState("KES");
  const [operationalStart, setOperationalStart] = useState("");
  const [operationalEnd, setOperationalEnd] = useState("");
  const [operationalLocation, setOperationalLocation] = useState("");
  const [operationalBudgetNotes, setOperationalBudgetNotes] = useState("");
  const [operationalOutputId, setOperationalOutputId] = useState("");
  const [outputChoices, setOutputChoices] = useState<Array<{ id: string; name: string }>>([]);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const ticketAssignee = directory.find((consultant) => consultant.id === ticketAssigneeId) ?? directory[0];
  const managerRecipients = directory.filter((person) => person.accessRole === "manager" && person.id !== requestorId);
  const hrRecipients = directory.filter((person) => person.accessRole === "admin" && person.id !== requestorId);
  const sheetDetails = {
    leave: {
      title: "Request Out of Office",
      description: "Goes to your line manager, then HR, for approval.",
      toast: "Out of Office request submitted - sent to your manager.",
    },
    isr: {
      title: "Raise an ISR ticket",
      description: "Pick the service area, then choose the specific lynchpin this should go to.",
      toast: "ISR ticket submitted.",
    },
    operational: {
      title: "Logistics, travel or field request",
      description: "Send the purpose, dates, location and estimated budget for approval.",
      toast: "Operational request submitted.",
    },
  }[sheet];

  useEffect(() => {
    let cancelled = false;
    fetch("/api/consultants/directory", { cache: "no-store" })
      .then(async (response) => response.ok ? response.json() : [])
      .then((rows) => {
        if (cancelled) return;
        setDirectory(rows);
        setTicketAssigneeId((current) => current || rows[0]?.id || "");
        setManagerRecipientId((current) => current || rows.find((person: any) => person.accessRole === "manager" && person.id !== requestorId)?.id || "");
        setHrRecipientId((current) => current || rows.find((person: any) => person.accessRole === "admin" && person.id !== requestorId)?.id || "");
      })
      .catch(() => {});
    fetch("/api/workstreams", { cache: "no-store" })
      .then(async (response) => response.ok ? response.json() : [])
      .then((rows) => { if (!cancelled) setOutputChoices(rows.map((row: any) => ({ id: row.id, name: row.name }))); })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [requestorId]);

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
      setSubject("");
      setDescription("");
      setSubmitError("");
    } else if (sheet === "leave") {
      setLeaveType("annual");
      setLeaveStart("");
      setLeaveEnd("");
      setCoverNote("");
      setSubmitError("");
    } else {
      setOperationalType("travel");
      setOperationalPurpose("");
      setOperationalBudget("");
      setOperationalCurrency("KES");
      setOperationalStart("");
      setOperationalEnd("");
      setOperationalLocation("");
      setOperationalBudgetNotes("");
      setOperationalOutputId("");
      setSubmitError("");
    }
  }, [sheet]);

  async function submitRequest() {
    setSubmitting(true);
    setSubmitError("");
    const payload = sheet === "leave"
      ? { leaveType, startDate: leaveStart, endDate: leaveEnd, workloadSupportNote: coverNote, managerRecipientId, hrRecipientId }
      : sheet === "isr"
        ? { subject, description, category: ticketCategory, assignedToId: ticketAssigneeId || null }
        : { type: operationalType, purpose: operationalPurpose, budgetEstimate: Number(operationalBudget), budgetCurrency: operationalCurrency, timeFrameStart: operationalStart, timeFrameEnd: operationalEnd, location: operationalLocation, budgetNotes: operationalBudgetNotes, ...(operationalOutputId ? { outputId: operationalOutputId } : {}) };
    try {
      const response = await fetch(sheet === "leave" ? "/api/leave" : sheet === "isr" ? "/api/isr" : "/api/operational-requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!response.ok) {
        const result = await response.json().catch(() => ({}));
        setSubmitError(result.error ?? "Request could not be submitted.");
        return;
      }
      const created = await response.json().catch(() => undefined);
      submitSheet(
        sheet === "isr" && ticketAssignee ? `ISR ticket submitted to ${ticketAssignee.name}.` : sheetDetails.toast,
        sheet === "leave" ? created : undefined,
      );
    } catch {
      setSubmitError("Connection error. Try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[rgba(20,16,12,.4)] p-4" onMouseDown={closeSheet}>
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="sheet-title"
        className="max-h-[90vh] w-full max-w-[520px] overflow-y-auto rounded-[14px] border border-[var(--rule)] bg-[var(--panel)] p-[22px] shadow-[var(--shadow)]"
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
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Send to manager">
                  <select required value={managerRecipientId} onChange={(event) => setManagerRecipientId(event.target.value)} className="field-input">
                    <option value="">Choose a manager</option>
                    {managerRecipients.map((person) => <option key={person.id} value={person.id}>{person.name}</option>)}
                  </select>
                </Field>
                <Field label="HR reviewer">
                  <select required value={hrRecipientId} onChange={(event) => setHrRecipientId(event.target.value)} className="field-input">
                    <option value="">Choose an admin</option>
                    {hrRecipients.map((person) => <option key={person.id} value={person.id}>{person.name}</option>)}
                  </select>
                </Field>
              </div>
              <Field label="Out of Office type">
                <select value={leaveType} onChange={(event) => setLeaveType(event.target.value)} className="field-input">
                  <option value="annual">Annual</option>
                  <option value="sick">Sick</option>
                  <option value="study">Study</option>
                  <option value="compassionate">Compassionate</option>
                  <option value="unpaid">Unpaid</option>
                  <option value="off_day">Off-day</option>
                  <option value="other">Other</option>
                </select>
              </Field>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Start date">
                  <input type="date" value={leaveStart} onChange={(event) => setLeaveStart(event.target.value)} className="field-input" />
                </Field>
                <Field label="End date">
                  <input type="date" value={leaveEnd} onChange={(event) => setLeaveEnd(event.target.value)} className="field-input" />
                </Field>
              </div>
              <Field label="Who covers your outputs?">
                <textarea rows={3} value={coverNote} onChange={(event) => setCoverNote(event.target.value)} className="field-input" />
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
                    {directory.map((consultant) => (
                      <option key={consultant.id} value={consultant.id}>
                        {consultant.name}
                      </option>
                    ))}
                  </select>
                </Field>
                <div className="rounded-[10px] border border-[var(--rule)] bg-[var(--panel-2)] p-3">
                  <p className="text-xs font-semibold uppercase tracking-wider text-[var(--ink-soft)]">Going to</p>
                  <div className="mt-2 flex items-center gap-3">
                    <span className="flex size-8 items-center justify-center overflow-hidden rounded-full bg-dd-orange font-mono text-xs font-bold text-neutral-950">
                      {ticketAssignee?.image ? <img src={ticketAssignee.image} alt="" className="size-full object-cover" /> : ticketAssignee?.initials ?? "??"}
                    </span>
                    <div>
                      <p className="text-sm font-semibold text-[var(--ink)]">{ticketAssignee?.name ?? "Choose a lynchpin"}</p>
                      <p className="text-xs text-[var(--ink-soft)]">{ticketCategory}{ticketAssignee ? ` - ${ticketAssignee.role}` : ""}</p>
                    </div>
                  </div>
                </div>
              <Field label="Subject">
                <input type="text" value={subject} onChange={(event) => setSubject(event.target.value)} className="field-input" />
              </Field>
              <Field label="Description">
                <textarea rows={4} value={description} onChange={(event) => setDescription(event.target.value)} className="field-input" />
              </Field>
            </>
          ) : (
            <>
              <Field label="Request type"><select value={operationalType} onChange={(event) => setOperationalType(event.target.value)} className="field-input"><option value="travel">Travel</option><option value="field_activity">Field activity</option><option value="logistics">Logistics</option><option value="procurement">Procurement</option></select></Field>
              <Field label="Purpose and requirements"><textarea required minLength={3} maxLength={3000} rows={4} value={operationalPurpose} onChange={(event) => setOperationalPurpose(event.target.value)} className="field-input" /></Field>
              <div className="grid gap-3 sm:grid-cols-2"><Field label="Start date"><input required type="date" value={operationalStart} onChange={(event) => setOperationalStart(event.target.value)} className="field-input" /></Field><Field label="End date"><input required type="date" min={operationalStart} value={operationalEnd} onChange={(event) => setOperationalEnd(event.target.value)} className="field-input" /></Field></div>
              <Field label="Location"><input required maxLength={300} value={operationalLocation} onChange={(event) => setOperationalLocation(event.target.value)} className="field-input" /></Field>
              <div className="grid gap-3 sm:grid-cols-[1fr_120px]"><Field label="Estimated budget"><input required type="number" min="0" step="0.01" value={operationalBudget} onChange={(event) => setOperationalBudget(event.target.value)} className="field-input" /></Field><Field label="Currency"><select value={operationalCurrency} onChange={(event) => setOperationalCurrency(event.target.value)} className="field-input"><option>KES</option><option>USD</option><option>TZS</option><option>UGX</option><option>RWF</option><option>ETB</option></select></Field></div>
              <Field label="Budget breakdown / notes"><textarea maxLength={2000} rows={2} value={operationalBudgetNotes} onChange={(event) => setOperationalBudgetNotes(event.target.value)} className="field-input" /></Field>
              <Field label="Related output (optional)"><select value={operationalOutputId} onChange={(event) => setOperationalOutputId(event.target.value)} className="field-input"><option value="">No linked output</option>{outputChoices.map((output) => <option key={output.id} value={output.id}>{output.name}</option>)}</select></Field>
            </>
          )}
        </div>

        {submitError ? <p role="alert" className="mt-3 text-sm text-dd-red">{submitError}</p> : null}

        <div className="mt-5 flex gap-2">
          <button type="button" disabled={submitting || (sheet === "isr" && !ticketAssignee) || (sheet === "leave" && (!managerRecipientId || !hrRecipientId)) || (sheet === "operational" && (!operationalBudget || !operationalStart || !operationalEnd || operationalEnd < operationalStart || !operationalLocation.trim()))} onClick={() => void submitRequest()} className="inline-flex flex-1 items-center justify-center gap-2 rounded-[8px] bg-[var(--teal)] px-3 py-2 text-sm font-medium text-white transition hover:bg-dd-red disabled:cursor-not-allowed disabled:opacity-50">
            <Check className="size-4" aria-hidden="true" />
            {submitting ? "Submitting…" : "Submit"}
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
  const percent = total > 0 ? Math.min((used / total) * 100, 100) : 0;
  return (
    <div className="grid grid-cols-[80px_1fr_54px] items-center gap-3 text-sm">
      <span className="font-medium">{label}</span>
      <span className="h-2 rounded bg-[var(--panel-2)]">
        <span className="block h-2 rounded bg-emerald-600" style={{ width: `${percent}%` }} />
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

function DetailRow({ label, children, editing = false }: { label: string; children: React.ReactNode; editing?: boolean }) {
  return (
    <div className={`${editing ? "grid gap-2 sm:grid-cols-[112px_minmax(0,1fr)] sm:items-center" : "flex items-center justify-between gap-4"} border-b border-neutral-100 pb-3 last:border-0 last:pb-0`}>
      <span className="text-xs font-semibold uppercase tracking-wider text-neutral-500">{label}</span>
      <span className={`${editing ? "min-w-0 text-left" : "text-right"} text-sm font-medium text-neutral-800 dark:text-[var(--ink)]`}>{children}</span>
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
