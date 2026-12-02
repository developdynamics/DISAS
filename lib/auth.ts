import NextAuth from "next-auth";
import { DrizzleAdapter } from "@auth/drizzle-adapter";
import EmailProvider from "next-auth/providers/email"; // magic-link, will be swapped out for SSO since DD has a workspace
import { db } from "@/db";
import { users, accounts, sessions, verificationTokens } from "@/db/schema";

const isProductionBuild = process.env.NEXT_PHASE === "phase-production-build";
const emailServer = process.env.EMAIL_SERVER ?? (isProductionBuild ? "smtp://localhost:1025" : undefined);
const emailFrom = process.env.EMAIL_FROM ?? (isProductionBuild ? "disas@example.local" : undefined);

export const { handlers, auth, signIn, signOut } = NextAuth({
  adapter: DrizzleAdapter(db, {
    usersTable: users,
    accountsTable: accounts,
    sessionsTable: sessions,
    verificationTokensTable: verificationTokens,
  }),
  providers: [
    EmailProvider({
      server: emailServer, // routed through Resend
      from: emailFrom,
    }),
  ],
  session: { strategy: "database" },
  callbacks: {
    async signIn({ user, email }) {
      if ((email as { verificationRequest?: boolean } | undefined)?.verificationRequest) {
        const address = user.email?.toLowerCase();
        return Boolean(address?.endsWith("@dd.africa"));
      }

      return true;
    },
    // Attach role onto the session so client components and route handlers can
    // branch on permissions without an extra DB round trip.
    async session({ session, user }) {
      if (session.user) {
        (session.user as any).id = user.id;
        (session.user as any).role = (user as any).role;
      }
      return session;
    },
  },
  pages: {
    signIn: "/login",
    verifyRequest: "/check-email",
  },
});
