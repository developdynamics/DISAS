"use server";

import { redirect } from "next/navigation";
import { isRedirectError } from "next/dist/client/components/redirect-error";
import { AuthError } from "next-auth";
import { z } from "zod";

const loginSchema = z.object({
  email: z.string().trim().email(),
  callbackUrl: z.string().optional(),
});

const DEFAULT_LOGIN_DESTINATION = "/consultants?view=profile";

function cleanCallbackUrl(value: string | undefined) {
  if (!value || !value.startsWith("/")) return DEFAULT_LOGIN_DESTINATION;
  if (value.startsWith("//")) return DEFAULT_LOGIN_DESTINATION;
  return value;
}

export async function requestLoginLink(formData: FormData) {
  const parsed = loginSchema.safeParse({
    email: formData.get("email"),
    callbackUrl: formData.get("callbackUrl"),
  });

  if (!parsed.success) {
    redirect("/login?error=invalid_email");
  }

  const email = parsed.data.email.toLowerCase();

  if (!email.endsWith("@dd.africa")) {
    redirect(`/login?error=access&email=${encodeURIComponent(email)}`);
  }

  try {
    const { signIn } = await import("@/lib/auth");
    const nextPath = cleanCallbackUrl(parsed.data.callbackUrl);

    await signIn("email", {
      email,
      redirectTo: nextPath,
      redirect: false,
    });
    redirect(`/check-email?email=${encodeURIComponent(email)}&next=${encodeURIComponent(nextPath)}`);
  } catch (error) {
    if (isRedirectError(error)) throw error;
    if (error instanceof AuthError) redirect(`/login?error=auth&email=${encodeURIComponent(email)}`);
    throw error;
  }
}
