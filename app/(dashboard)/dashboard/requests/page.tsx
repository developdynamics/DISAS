import { auth } from "@/lib/auth";
import { RequestReviewPanel } from "./request-review-panel";

export default async function RequestsPage() {
  const session = await auth();
  const role = (session?.user as { role?: string } | undefined)?.role;

  return <RequestReviewPanel isAdmin={role === "admin"} />;
}
