# DISAS — DD Internal Systems & Alignment System

DISAS (DD Internal System and Allignment Structure) is a tailored system for DD to track internal operations,
  client projects and also show individual capacity within the team to ensure efficiency.
It also houses the same function as the DD-HOMEBASE, only that DISAS is automated and has everything in-house.
For more in-depth details, "DD Internal Systems & Alignment Structure - Concept note/system design document" has 
  more information on the system.
DISAS is an Next.js web based application and a Tyescript using Drizzle ORM as the configuration for the backend.

## Backend status

The repository includes a Neon/Postgres schema and authenticated API routes for consultants, users, workstreams and activities, dependencies, capacity allocations, alignment records, leave, and internal service and operational requests. Apply the database migrations before using those routes.

Magic-link authentication uses Auth.js and Resend SMTP. Only `@dd.africa` addresses can request links. Set `INITIAL_ADMIN_EMAIL` to the first admin's address before that person signs in.
Set both `AUTH_URL` and `NEXTAUTH_URL` to the app's public origin in deployment; `AUTH_URL` is also used by Auth.js to trust the configured host.

Sentry captures browser and server errors when `NEXT_PUBLIC_SENTRY_DSN` is configured. Source-map uploads during builds additionally need `SENTRY_ORG`, `SENTRY_PROJECT`, and `SENTRY_AUTH_TOKEN`. To display unresolved issues in the admin-only developer panel, set `SENTRY_API_TOKEN` to a separate token with the `event:read` scope.

Cloudflare R2 and Google Calendar variables are reserved for future integrations; their application flows are not implemented yet. Consult the DISAS developer workplan for planned features.

## Getting started

```bash
npm install
mkdir -p env
cp .env.example env/.env.local
ln -s env/.env.local .env.local # Next.js reads root .env.local; this link points to the ignored env folder
npm exec auth secret           # generates a secret in the root .env.local link
npm run db:check                # verify Neon connectivity without printing credentials
npm run db:migrate              # apply committed migrations using DIRECT_URL or Neon CLI's DATABASE_URL_UNPOOLED
npm run dev
```

Set the Neon and Resend values in `env/.env.local` before starting the app. Run `npm run db:generate` after changing the Drizzle schema, then commit the generated migration files.


