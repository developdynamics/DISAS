import AlignmentManager from "./alignment-manager";
import { auth } from "@/lib/auth";

export default async function AlignmentPage() {
  const session = await auth();
  const role = (session?.user as { role?: string } | undefined)?.role;
  return <AlignmentManager isAdmin={role === "admin"} />;
}
