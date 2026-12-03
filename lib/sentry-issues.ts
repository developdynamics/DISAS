import { z } from "zod";

const issueSchema = z.object({
  id: z.string(),
  shortId: z.string().optional(),
  title: z.string(),
  culprit: z.string().optional(),
  level: z.string().optional(),
  status: z.string().optional(),
  count: z.union([z.string(), z.number()]).optional(),
  userCount: z.union([z.string(), z.number()]).optional(),
  lastSeen: z.string().nullable().optional(),
  permalink: z.string().url().optional(),
  project: z.object({ name: z.string(), slug: z.string().optional() }).optional(),
});

const issueListSchema = z.array(issueSchema);

export type SentryIssue = z.infer<typeof issueSchema>;
export type SentryIssueFeed =
  | { state: "ready"; issues: SentryIssue[] }
  | { state: "unconfigured" | "unavailable"; issues: [] };

export async function getSentryIssues(): Promise<SentryIssueFeed> {
  const org = process.env.SENTRY_ORG?.trim();
  const project = process.env.SENTRY_PROJECT?.trim();
  const token = process.env.SENTRY_API_TOKEN?.trim();
  if (!org || !project || !token) return { state: "unconfigured", issues: [] };

  const baseUrl = (process.env.SENTRY_URL?.trim() || "https://sentry.io").replace(/\/+$/, "");
  const query = new URLSearchParams({
    project,
    statsPeriod: "24h",
    query: "is:unresolved",
    sort: "date",
    limit: "10",
  });

  try {
    const response = await fetch(
      `${baseUrl}/api/0/organizations/${encodeURIComponent(org)}/issues/?${query}`,
      {
        headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
        cache: "no-store",
        signal: AbortSignal.timeout(5000),
      },
    );
    if (!response.ok) return { state: "unavailable", issues: [] };

    const parsed = issueListSchema.safeParse(await response.json());
    if (!parsed.success) return { state: "unavailable", issues: [] };
    return { state: "ready", issues: parsed.data };
  } catch {
    return { state: "unavailable", issues: [] };
  }
}
