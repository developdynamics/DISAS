import { Mail } from "lucide-react";
import { AuthBrandPanel } from "@/components/auth-brand-panel";
import { AuthSubmitButton } from "@/components/auth-submit-button";
import { requestLoginLink } from "../actions";

type LoginSearchParams = {
  email?: string;
  error?: string;
  callbackUrl?: string;
};

const DEFAULT_LOGIN_DESTINATION = "/consultants?view=profile";
// this is the main login page that every lynchpin sees as a start
export default async function LoginPage({ searchParams }: { searchParams: Promise<LoginSearchParams> }) {
  const params = await searchParams;
  const errorMessage =
    params.error === "access"
      ? "That address isn't on the DD access list. Use your @dd.africa email, or ask an admin to add you."
      : params.error === "invalid_email"
        ? "Enter a valid email address."
        : params.error
          ? "We could not send the sign-in link. Check your email settings and try again."
          : "";
// this is side by side thing you see on the screen, the left side is the brand panel and the right side is the login form
  return (
    <main className="min-h-screen bg-[#F5F2EA] text-[#1C1815] dark:bg-[var(--bg)] dark:text-[var(--ink)]">
      <section className="grid min-h-screen grid-cols-1 lg:grid-cols-[1.1fr_1fr]">
        <AuthBrandPanel />

        <section className="flex flex-col items-center justify-center gap-7 px-[18px] pb-10 pt-7 lg:px-6 lg:py-10">
          <div className="w-full max-w-[410px] rounded-[18px] border border-[#E7E0D2] bg-white px-[22px] py-7 shadow-[0_1px_2px_rgba(28,24,21,.06),0_24px_48px_-24px_rgba(28,24,21,.28)] dark:border-[var(--rule)] dark:bg-[var(--panel)] dark:shadow-[var(--shadow)] lg:px-8 lg:py-[34px]">
            <h1 className="text-2xl font-semibold tracking-[-.015em]">Welcome to DISAS</h1>
            <p className="mt-1.5 text-sm leading-[1.55] text-[#6B6257] dark:text-[#B4AB9B]">
              Enter your DD email and we'll send you a one-time sign-in link. No password to remember.
            </p>

            <form action={requestLoginLink} noValidate className="mt-6">
              <input type="hidden" name="callbackUrl" value={params.callbackUrl ?? DEFAULT_LOGIN_DESTINATION} />
              <label htmlFor="email" className="mb-[7px] block text-[12.5px] font-medium text-[#6B6257] dark:text-[#B4AB9B]">
                Work email
              </label>
              <div className="relative">
                <Mail
                  className="pointer-events-none absolute left-3.5 top-1/2 size-[17px] -translate-y-1/2 text-[#9C9384] dark:text-[#7C7466]"
                  strokeWidth={1.8}
                  aria-hidden="true"
                />
                <input
                  id="email"
                  name="email"
                  type="email"
                  inputMode="email"
                  autoComplete="email"
                  required
                  aria-describedby="err"
                  aria-invalid={Boolean(errorMessage)}
                  defaultValue={params.email ?? ""}
                  placeholder="you@dd.africa"
                  className="h-12 w-full rounded-[11px] border border-[#D6CCB8] bg-[#FBF9F4] px-3.5 pl-[42px] text-[15px] text-[#1C1815] outline-none transition placeholder:text-[#9C9384] focus:border-dd-red focus:bg-white focus:shadow-[0_0_0_4px_#F6DADE] aria-[invalid=true]:border-dd-red dark:border-[var(--rule-strong)] dark:bg-[var(--panel-2)] dark:text-[var(--ink)] dark:placeholder:text-[var(--ink-faint)] dark:focus:bg-[var(--panel)] dark:focus:shadow-[0_0_0_4px_#351217]"
                />
              </div>

              {errorMessage ? (
                <p id="err" role="alert" className="mt-2.5 rounded-[9px] bg-[#F6DADE] px-3 py-2.5 text-[12.5px] leading-[1.45] text-dd-red dark:bg-[#3A1A20]">
                  {errorMessage}
                </p>
              ) : (
                <p id="err" className="sr-only">
                  Use your DD work email address.
                </p>
              )}

              <AuthSubmitButton />
            </form>

            <div className="mt-5 rounded-[11px] border border-[#E7E0D2] bg-[#FBF9F4] px-3.5 py-[13px] text-[12.5px] leading-[1.5] text-[#6B6257] dark:border-[var(--rule)] dark:bg-[var(--panel-2)] dark:text-[var(--ink-soft)]">
              <span className="font-semibold text-[#1C1815] dark:text-[#F1ECE0]">First time here?</span> Use the same step. Your account is created the first time you sign in with a DD address.
            </div>
          </div>
          
          <p className="text-center text-xs leading-[1.6] text-[#9C9384] dark:text-[#7C7466]">
            Internal system for Development Dynamics staff.
            <br /> 
            Trouble signing in? Contact your DISAS admin.
            <br />
            Technical issues?, contact the dev!.
          </p>
        </section>
      </section>
    </main>
  );
}
