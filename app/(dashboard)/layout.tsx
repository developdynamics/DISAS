import { DashboardShell } from "@/components/dashboard-shell";
import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const session = await auth();
  if (!session) redirect("/login");

  const role = (session.user as { role?: string } | undefined)?.role;
  if (role !== "admin" && role !== "manager") redirect("/consultants?view=profile");

  const profile = session.user as { id?: string; name?: string | null; image?: string | null } | undefined;
  const persistedProfile = profile?.id ? await db.query.users.findFirst({ columns: { name: true, image: true }, where: eq(users.id, profile.id) }) : null;

  return (
    <DashboardShell profileName={persistedProfile?.name ?? profile?.name ?? null} profileImage={persistedProfile?.image ?? null}>
      {children}
    </DashboardShell>
  );
}
