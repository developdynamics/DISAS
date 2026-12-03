"use client";

import * as Sentry from "@sentry/nextjs";
import { useEffect } from "react";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    Sentry.captureException(error);
  }, [error]);

  return (
    <html lang="en">
      <body style={{ margin: 0, background: "#f5f2ea", color: "#1c1815", fontFamily: "system-ui, sans-serif" }}>
        <main style={{ display: "grid", minHeight: "100vh", placeContent: "center", padding: 24, textAlign: "center" }}>
          <h1>Something went wrong</h1>
          <p>We could not load this page. Try again, or contact your DISAS admin if it keeps happening.</p>
          <button onClick={reset} style={{ justifySelf: "center", padding: "10px 16px", cursor: "pointer" }}>
            Try again
          </button>
        </main>
      </body>
    </html>
  );
}
