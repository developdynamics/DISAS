import Link from "next/link";
import { MailCheck } from "lucide-react";
import { AuthBrandPanel } from "@/components/auth-brand-panel";

type CheckEmailSearchParams = {
  email?: string;
  next?: string;
};

const DEFAULT_LOGIN_DESTINATION = "/consultants?view=profile";

export default async function CheckEmailPage({ searchParams }: { searchParams: Promise<CheckEmailSearchParams> }) {
  const params = await searchParams;
  const nextPath = params.next && params.next.startsWith("/") && !params.next.startsWith("//") ? params.next : DEFAULT_LOGIN_DESTINATION;

  return (
    <main className="min-h-screen bg-[#F5F2EA] text-[#1C1815] dark:bg-[var(--bg)] dark:text-[var(--ink)]">
      <section className="grid min-h-screen grid-cols-1 lg:grid-cols-[1.1fr_1fr]">
        <AuthBrandPanel />

        <section className="flex flex-col items-center justify-center gap-7 px-[18px] pb-10 pt-7 lg:px-6 lg:py-10">
          <div className="w-full max-w-[410px] rounded-[18px] border border-[#E7E0D2] bg-white px-[22px] py-7 text-center shadow-[0_1px_2px_rgba(28,24,21,.06),0_24px_48px_-24px_rgba(28,24,21,.28)] dark:border-[var(--rule)] dark:bg-[var(--panel)] dark:shadow-[var(--shadow)] lg:px-8 lg:py-[34px]">
            <div className="mx-auto mb-[18px] flex size-16 animate-[auth-pop_.4s_ease-out] items-center justify-center rounded-full bg-[#DCEAE5] text-[#2E6F62] motion-reduce:animate-none dark:bg-[#17322B]">
              <MailCheck className="size-7" strokeWidth={1.8} aria-hidden="true" />
            </div>
            <h1 className="text-2xl font-semibold tracking-[-.015em]">Check your inbox</h1>
            <p className="mt-2 text-sm leading-[1.55] text-[#6B6257] dark:text-[#B4AB9B]">We sent a sign-in link to</p>
            <p className="mt-1 break-all text-sm font-semibold text-[#1C1815] dark:text-[#F1ECE0]">{params.email ?? "your DD email address"}</p>
            <p className="mt-2.5 text-[13px] leading-6 text-[#6B6257] dark:text-[#B4AB9B]">Open it on this device. The link works once.</p>

            <div className="mt-[22px] border-t border-[#E7E0D2] pt-[18px] text-[13px] text-[#9C9384] dark:border-[var(--rule)] dark:text-[var(--ink-faint)]">
              Didn't get it?{" "}
              <Link
                href={`/login?callbackUrl=${encodeURIComponent(nextPath)}${params.email ? `&email=${encodeURIComponent(params.email)}` : ""}`}
                className="font-semibold text-dd-red"
              >
                Resend link
              </Link>
              <div className="mt-2.5">
                <Link href="/login" className="font-medium text-[#6B6257] dark:text-[#B4AB9B]">
                  Use a different email
                </Link>
              </div>
            </div>
          </div>

          <p className="text-center text-xs leading-[1.6] text-[#9C9384] dark:text-[#7C7466]">
            Internal system for Development Dynamics staff.
            <br />
            Trouble signing in? Contact your DISAS admin.
          </p>

          <Link href={nextPath} className="sr-only">
            Continue after verification
          </Link>
        </section>
      </section>
    </main>
  );
}
