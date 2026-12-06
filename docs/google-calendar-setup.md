# Google Calendar setup

## 1. Create the Google OAuth client

1. In Google Cloud Console, create or select the DISAS project.
2. Enable **Google Calendar API**.
3. Configure Google Auth Platform branding and audience. Use **Internal** only if everyone who will connect has an account in the same Google Workspace organization. Otherwise use **External** and add the team as test users while testing.
4. Create an OAuth client with application type **Web application**.
5. Add these authorized redirect URIs (the URI must match exactly):
   - `http://localhost:3000/api/calendar/google/callback`
   - `https://YOUR_PRODUCTION_HOST/api/calendar/google/callback`
6. Use the read-only event scope requested by the app: `https://www.googleapis.com/auth/calendar.events.readonly`.

The app uses the server-side OAuth code flow and does not need an authorized JavaScript origin. Google account email must match the signed-in DISAS email so a user cannot accidentally connect a different person's calendar.

## 2. Set private environment variables

Add these to the ignored local environment file (do not commit it):

```dotenv
GOOGLE_CALENDAR_CLIENT_ID=your-client-id
GOOGLE_CALENDAR_CLIENT_SECRET=your-client-secret
GOOGLE_CALENDAR_REDIRECT_URI=http://localhost:3000/api/calendar/google/callback
GOOGLE_CALENDAR_TOKEN_ENCRYPTION_KEY=your-generated-key
```

Generate the encryption key in a terminal with:

```bash
openssl rand -base64 32
```

Keep this key private and stable. Changing it makes already stored Google tokens unreadable, so every user would need to reconnect. In Vercel set `GOOGLE_CALENDAR_REDIRECT_URI` to `https://YOUR_PRODUCTION_HOST/api/calendar/google/callback`, and set the client ID, client secret, and encryption key for the environments where the feature should be available. Then redeploy.

## 3. Apply the database migration

Run `npm run db:migrate` with `DIRECT_URL` (or `DATABASE_URL_UNPOOLED`) set to the direct Neon connection. This creates the per-user connection and selected-week event tables.

## 4. Connect each consultant

Each consultant signs in to DISAS using the same email address as their Google account, opens **Profile → Outputs** or the consultant dashboard's **Outputs and weekly plan**, then selects **Connect Google Calendar**. They approve access to their own account. This is an individual connection; there is no shared calendar credential that can connect everyone silently.

Open a monthly output, expand **Open weekly outputs**, and choose Week 1–4. That week's calendar events and available Meet links appear alongside its activities. DISAS requests events only for the selected week, stores only that week's event details, and refreshes them when that week is opened. The refresh icon fetches the latest week from Google. Disconnecting removes the saved token and cached events from DISAS.

Google can require OAuth verification before a public production app may request calendar event access. Keep the OAuth app in testing while configuring the team; review the Google OAuth verification requirements before making the consent screen public.
