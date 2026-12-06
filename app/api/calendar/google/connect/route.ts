import { randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import { getRequestIdentity } from "@/lib/request-auth";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const identity = await getRequestIdentity();
  if (!identity) return NextResponse.redirect(new URL("/login?callbackUrl=%2Fconsultants", request.url));

  const clientId = process.env.GOOGLE_CALENDAR_CLIENT_ID?.trim();
  const clientSecret = process.env.GOOGLE_CALENDAR_CLIENT_SECRET?.trim();
  const encryptionKey = process.env.GOOGLE_CALENDAR_TOKEN_ENCRYPTION_KEY?.trim();
  if (!clientId || !clientSecret || !encryptionKey) {
    return NextResponse.redirect(new URL("/consultants?view=profile&calendar=not-configured", request.url));
  }

  const state = randomBytes(32).toString("base64url");
  const cookieStore = await cookies();
  cookieStore.set("google-calendar-oauth-state", state, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/api/calendar/google",
    maxAge: 10 * 60,
  });

  const configuredBase = process.env.AUTH_URL?.trim() || process.env.NEXTAUTH_URL?.trim() || request.nextUrl.origin;
  const redirectUri = process.env.GOOGLE_CALENDAR_REDIRECT_URI?.trim()
    || new URL("/api/calendar/google/callback", configuredBase).toString();
  const authorization = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  authorization.search = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: "code",
    scope: "openid email https://www.googleapis.com/auth/calendar.events.readonly",
    access_type: "offline",
    prompt: "consent",
    include_granted_scopes: "true",
    state,
  }).toString();

  return NextResponse.redirect(authorization);
}
