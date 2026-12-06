"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { BarChart3, ClipboardCheck, GitBranch, LayoutDashboard, Layers3, PanelLeftClose, PanelLeftOpen, UsersRound } from "lucide-react";
import { BrandLogo } from "@/components/brand-logo";

const SIDEBAR_KEY = "disas-sidebar-collapsed";

const navItems = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/dashboard/consultants", label: "Lynchpins", icon: UsersRound },
  { href: "/dashboard/workstreams", label: "Workstreams", icon: BarChart3 },
  { href: "/dashboard/alignment", label: "Alignment setup", icon: Layers3 },
  { href: "/dashboard/dependencies", label: "Dependencies", icon: GitBranch },
  { href: "/dashboard/requests", label: "Requests", icon: ClipboardCheck },
  { href: "/dashboard/viz", label: "Viz", icon: BarChart3 },
];

type DashboardShellProps = {
  children: React.ReactNode;
  profileName: string | null;
  profileImage: string | null;
};

export function DashboardShell({ children, profileName, profileImage }: DashboardShellProps) {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);

  useEffect(() => {
    try {
      setCollapsed(window.localStorage.getItem(SIDEBAR_KEY) === "true");
    } catch {}
  }, []);

  function toggleCollapsed() {
    setCollapsed((current) => {
      const next = !current;
      try {
        window.localStorage.setItem(SIDEBAR_KEY, String(next));
      } catch {}
      return next;
    });
  }

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--ink)]">
      <aside
        className={`fixed inset-y-0 left-0 z-20 hidden flex-col border-r transition-all duration-200 lg:flex ${
          collapsed
            ? "w-12 border-neutral-900 bg-neutral-950 px-2 py-3 text-white"
            : "w-64 border-[var(--rule)] bg-[var(--panel)] px-4 py-5"
        }`}
      >
        <div className={`flex items-center ${collapsed ? "justify-center" : "justify-between gap-3"}`}>
          {collapsed ? null : (
            <Link href="/dashboard" className="flex min-w-0 items-center gap-3">
              <BrandLogo />
              <span className="min-w-0">
                <span className="block text-sm font-semibold">DISAS</span>
                <span className="block truncate text-xs text-[var(--ink-faint)]">Internal alignment</span>
              </span>
            </Link>
          )}

          <button
            type="button"
            onClick={toggleCollapsed}
            className={`flex size-8 items-center justify-center rounded transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-dd-red ${
              collapsed ? "text-white hover:bg-white/10" : "border border-[var(--rule)] text-[var(--ink-soft)] hover:bg-[var(--panel-2)]"
            }`}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            {collapsed ? <PanelLeftOpen className="size-4" aria-hidden="true" /> : <PanelLeftClose className="size-4" aria-hidden="true" />}
          </button>
        </div>

        <nav className={collapsed ? "mt-6 space-y-2" : "mt-8 space-y-1"}>
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = item.href === "/dashboard" ? pathname === item.href : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                title={collapsed ? item.label : undefined}
                className={`flex items-center rounded text-sm font-medium transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-dd-red ${
                  collapsed
                    ? `size-8 justify-center ${active ? "bg-dd-red text-white" : "text-neutral-300 hover:bg-white/10 hover:text-white"}`
                    : `gap-3 px-3 py-2 ${
                        active
                          ? "bg-[var(--panel-2)] text-[var(--ink)]"
                          : "text-[var(--ink-soft)] hover:bg-[var(--panel-2)] hover:text-[var(--ink)]"
                      }`
                }`}
              >
                <Icon className="size-4 shrink-0" aria-hidden="true" />
                {collapsed ? <span className="sr-only">{item.label}</span> : item.label}
              </Link>
            );
          })}
        </nav>

        <div className={`mt-auto border-t pt-4 ${collapsed ? "border-white/15" : "border-[var(--rule)]"}`}>
          <Link
            href="/consultants?view=profile"
            aria-label="Open my consultant profile"
            title={collapsed ? "My profile" : undefined}
            className={`flex items-center rounded-lg transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-dd-red ${
              collapsed ? "justify-center" : "gap-3 px-2 py-2 hover:bg-[var(--panel-2)]"
            }`}
          >
            <span className="flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-full bg-dd-red text-xs font-semibold text-white ring-1 ring-black/10">
              {profileImage ? (
                <Image
                  src={profileImage}
                  alt=""
                  width={32}
                  height={32}
                  unoptimized
                  className="size-full object-cover"
                />
              ) : (
                profileName?.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase() || "ME"
              )}
            </span>
            {collapsed ? null : (
              <span className="min-w-0">
                <span className="block truncate text-sm font-medium text-[var(--ink)]">{profileName || "My profile"}</span>
                <span className="block text-xs text-[var(--ink-faint)]">Consultant profile</span>
              </span>
            )}
          </Link>
        </div>
      </aside>

      <div className={collapsed ? "transition-all duration-200 lg:pl-12" : "transition-all duration-200 lg:pl-64"}>
        <header className="sticky top-0 z-10 border-b border-[var(--rule)] bg-[var(--panel)] px-4 py-3 backdrop-blur lg:px-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-dd-red">DISAS</p>
            </div>
            <nav className="flex gap-1 overflow-x-auto lg:hidden">
              {navItems.map((item) => {
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className="flex size-10 shrink-0 items-center justify-center rounded border border-[var(--rule)] bg-[var(--panel)] text-[var(--ink-soft)]"
                    title={item.label}
                  >
                    <Icon className="size-4" aria-hidden="true" />
                    <span className="sr-only">{item.label}</span>
                  </Link>
                );
              })}
            </nav>
          </div>
        </header>

        {children}
      </div>
    </div>
  );
}
