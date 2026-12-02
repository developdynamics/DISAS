import { redirect } from "next/navigation";

type SignupSearchParams = {
  email?: string;
  callbackUrl?: string;
};

export default async function SignupPage({ searchParams }: { searchParams: Promise<SignupSearchParams> }) {
  const params = await searchParams;
  const query = new URLSearchParams();

  if (params.email) query.set("email", params.email);
  if (params.callbackUrl) query.set("callbackUrl", params.callbackUrl);

  redirect(`/login${query.size ? `?${query.toString()}` : ""}`);
}
