import { LynchpinWorkspace } from "@/components/lynchpin-workspace";
import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";

type ConsultantsSearchParams = {
  view?: string;
  tab?: string;
};

export default async function PersonalConsultantWorkspacePage({ searchParams }: { searchParams: Promise<ConsultantsSearchParams> }) {
  const session = await auth();
  if (!session) redirect("/login?callbackUrl=%2Fconsultants%3Fview%3Dprofile");

  const params = await searchParams;
  const initialView = params.view === "profile" ? "profile" : "dashboard";
  const initialProfileTab = params.tab === "outputs" ? "outputs" : "overview";
  const role = (session.user as { role?: string } | undefined)?.role;

  return <LynchpinWorkspace initialView={initialView} initialProfileTab={initialProfileTab} isAdmin={role === "admin"} />;
}
