import path from "node:path";
import type { NextConfig } from "next";
import { withSentryConfig } from "@sentry/nextjs";

// A dev tunnel or reverse proxy can give the browser and Next.js different
// host headers. Trust only the explicit Auth.js origins for Server Actions.
const serverActionAllowedOrigins = [process.env.AUTH_URL, process.env.NEXTAUTH_URL]
  .flatMap((value) => {
    if (!value) return [];
    try {
      return [new URL(value).host];
    } catch {
      return [];
    }
  });

const nextConfig: NextConfig = {
  outputFileTracingRoot: path.join(__dirname),
  experimental: {
    serverActions: {
      allowedOrigins: serverActionAllowedOrigins,
    },
  },
};

const sentryUploadConfigured = Boolean(
  process.env.SENTRY_ORG && process.env.SENTRY_PROJECT && process.env.SENTRY_AUTH_TOKEN,
);

export default withSentryConfig(nextConfig, {
  org: process.env.SENTRY_ORG,
  project: process.env.SENTRY_PROJECT,
  authToken: process.env.SENTRY_AUTH_TOKEN,
  silent: !process.env.CI,
  telemetry: false,
  sourcemaps: {
    disable: !sentryUploadConfigured,
    deleteSourcemapsAfterUpload: true,
  },
});
