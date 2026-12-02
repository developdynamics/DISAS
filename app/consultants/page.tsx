import { LynchpinWorkspace } from "@/components/lynchpin-workspace";

type ConsultantsSearchParams = {
  view?: string;
};

export default async function PersonalConsultantWorkspacePage({ searchParams }: { searchParams: Promise<ConsultantsSearchParams> }) {
  const params = await searchParams;
  const initialView = params.view === "profile" ? "profile" : "dashboard";

  return <LynchpinWorkspace initialView={initialView} />;
}
