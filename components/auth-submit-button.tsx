"use client";

import { useFormStatus } from "react-dom";
import { LoaderCircle, Mail } from "lucide-react";

export function AuthSubmitButton() {
  const { pending } = useFormStatus();

  return (
    <button
      type="submit"
      disabled={pending}
      className="mt-4 inline-flex h-12 w-full items-center justify-center gap-[9px] rounded-[11px] bg-[var(--red)] text-[15px] font-semibold text-white shadow-[0_10px_22px_-10px_rgba(200,16,46,.75)] transition hover:bg-[var(--red-dark)] active:translate-y-px disabled:cursor-progress disabled:opacity-75 motion-reduce:transition-none"
    >
      {pending ? <LoaderCircle className="size-4 animate-spin motion-reduce:animate-none" aria-hidden="true" /> : <Mail className="size-4" aria-hidden="true" />}
      {pending ? "Sending link..." : "Email me a sign-in link"}
    </button>
  );
}
