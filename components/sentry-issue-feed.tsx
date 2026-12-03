import type { SentryIssueFeed } from "@/lib/sentry-issues";

function formatLastSeen(value: string | null | undefined) {
  if (!value) return "Last seen unknown";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Last seen unknown";
  return `Last seen ${date.toLocaleString()}`;
}

export function SentryIssueFeed({ feed }: { feed: SentryIssueFeed }) {
  return (
    <aside
      aria-label="Sentry issue feed"
      className="absolute left-5 top-24 z-30 max-h-[65vh] w-[min(360px,calc(100vw-2.5rem))] overflow-y-auto border border-white/15 bg-black/85 p-4 font-mono text-xs text-white shadow-2xl backdrop-blur-md sm:left-8"
    >
      <div className="mb-3 flex items-center justify-between gap-3 border-b border-white/15 pb-2">
        <h1 className="text-[11px] uppercase tracking-[0.16em]">Sentry / unresolved</h1>
        <span className="text-neutral-500">24h</span>
      </div>

      {feed.state === "unconfigured" ? (
        <p className="leading-5 text-neutral-400">
          Issue feed not connected. Configure SENTRY_ORG, SENTRY_PROJECT, and SENTRY_API_TOKEN.
        </p>
      ) : feed.state === "unavailable" ? (
        <p className="leading-5 text-neutral-400">Sentry could not be reached. Check the API token and project settings.</p>
      ) : feed.issues.length === 0 ? (
        <p className="leading-5 text-neutral-400">No unresolved issues were reported in the last 24 hours.</p>
      ) : (
        <ul className="space-y-3">
          {feed.issues.map((issue) => (
            <li key={issue.id} className="border-b border-white/10 pb-3 last:border-0 last:pb-0">
              {issue.permalink ? (
                <a href={issue.permalink} target="_blank" rel="noreferrer" className="font-semibold leading-5 text-white hover:underline">
                  {issue.title}
                </a>
              ) : (
                <p className="font-semibold leading-5">{issue.title}</p>
              )}
              <p className="mt-1 text-neutral-400">
                {[issue.shortId, issue.project?.name, issue.level].filter(Boolean).join(" · ") || "DISAS issue"}
              </p>
              <p className="mt-1 text-neutral-500">
                {issue.count ?? "?"} events · {issue.userCount ?? "?"} users · {formatLastSeen(issue.lastSeen)}
              </p>
            </li>
          ))}
        </ul>
      )}
    </aside>
  );
}
