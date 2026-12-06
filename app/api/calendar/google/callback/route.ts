import { and, eq } from "drizzle-orm";
import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { googleCalendarConnections } from "@/db/schema";
import { encryptCalendarToken } from "@/lib/google-calendar-crypto";
import { getRequestIdentity } from "@/lib/request-auth";

export const runtime = "nodejs";

function profileRedirect(request: NextRequest, result: string) {
  return NextResponse.redirect(new URL(`/consultants?view=profile&tab=outputs&calendar=${encodeURIComponent(result)}`, request.url));
}

export async function GET(request: NextRequest) {
  const cookieStore = await cookies();
  const expectedState = cookieStore.get("google-calendar-oauth-state")?.value;
  cookieStore.delete("google-calendar-oauth-state");
  const state = request.nextUrl.searchParams.get("state");
  if (!expectedState || !state || state !== expectedState) return profileRedirect(request, "state-error");

  const identity = await getRequestIdentity();
  if (!identity) return NextResponse.redirect(new URL("/login?callbackUrl=%2Fconsultants%3Fview%3Dprofile", request.url));

  const oauthError = request.nextUrl.searchParams.get("error");
  const code = request.nextUrl.searchParams.get("code");
  if (oauthError || !code) return profileRedirect(request, "cancelled");

  const clientId = process.env.GOOGLE_CALENDAR_CLIENT_ID?.trim();
  const clientSecret = process.env.GOOGLE_CALENDAR_CLIENT_SECRET?.trim();
  if (!clientId || !clientSecret) return profileRedirect(request, "not-configured");

  try {
    const configuredBase = process.env.AUTH_URL?.trim() || process.env.NEXTAUTH_URL?.trim() || request.nextUrl.origin;
    const redirectUri = process.env.GOOGLE_CALENDAR_REDIRECT_URI?.trim()
      || new URL("/api/calendar/google/callback", configuredBase).toString();
    const tokenResponse = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: redirectUri,
        grant_type: "authorization_code",
      }),
      cache: "no-store",
    });
    const tokens = await tokenResponse.json();
    if (!tokenResponse.ok || typeof tokens.access_token !== "string") return profileRedirect(request, "token-error");

    const userResponse = await fetch("https://www.googleapis.com/oauth2/v2/userinfo", {
      headers: { Authorization: `Bearer ${tokens.access_token}` },
      cache: "no-store",
    });
    const googleUser = await userResponse.json();
    if (!userResponse.ok || typeof googleUser.email !== "string" || googleUser.verified_email !== true) return profileRedirect(request, "account-error");
    if (identity.email && googleUser.email.toLowerCase() !== identity.email.toLowerCase()) return profileRedirect(request, "email-mismatch");

    const existing = await db.query.googleCalendarConnections.findFirst({ where: eq(googleCalendarConnections.userId, identity.userId) });
    const refreshToken = typeof tokens.refresh_token === "string" ? tokens.refresh_token : null;
    if (!refreshToken && !existing?.encryptedRefreshToken) return profileRedirect(request, "refresh-token-missing");

    await db.insert(googleCalendarConnections).values({
      userId: identity.userId,
      googleEmail: googleUser.email.toLowerCase(),
      encryptedRefreshToken: refreshToken ? encryptCalendarToken(refreshToken) : existing!.encryptedRefreshToken,
      encryptedAccessToken: encryptCalendarToken(tokens.access_token),
      accessTokenExpiresAt: new Date(Date.now() + Number(tokens.expires_in ?? 3600) * 1000),
      lastSyncedAt: existing?.lastSyncedAt ?? null,
      updatedAt: new Date(),
    }).onConflictDoUpdate({
      target: googleCalendarConnections.userId,
      set: {
        googleEmail: googleUser.email.toLowerCase(),
        encryptedRefreshToken: refreshToken ? encryptCalendarToken(refreshToken) : existing!.encryptedRefreshToken,
        encryptedAccessToken: encryptCalendarToken(tokens.access_token),
        accessTokenExpiresAt: new Date(Date.now() + Number(tokens.expires_in ?? 3600) * 1000),
        updatedAt: new Date(),
      },
    });
    return profileRedirect(request, "connected");
  } catch {
    return profileRedirect(request, "connection-error");
  }
}
