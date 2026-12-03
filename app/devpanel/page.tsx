import type { Metadata } from "next";
import { DevParticleSphere } from "@/components/dev-particle-sphere";
import { auth } from "@/lib/auth";
import { getSentryIssues } from "@/lib/sentry-issues";
import { SentryIssueFeed } from "@/components/sentry-issue-feed";
import { redirect } from "next/navigation";

export const metadata: Metadata = {
  title: "Developer Panel | DISAS",
  description: "DISAS developer system surface",
};

export default async function DevPanelPage() {
  const session = await auth();
  if (!session) redirect("/login?callbackUrl=%2Fdevpanel");
  const role = (session.user as { role?: string } | undefined)?.role;
  if (role !== "admin") redirect("/dashboard");

  const sentryFeed = await getSentryIssues();

  return (
    <>
      <DevParticleSphere />
      <SentryIssueFeed feed={sentryFeed} />
    </>
  );
}
