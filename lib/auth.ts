import NextAuth from "next-auth";
import { DrizzleAdapter } from "@auth/drizzle-adapter";
import EmailProvider from "next-auth/providers/email"; // magic-link, will be swapped out for SSO since DD has a workspace
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { accounts, consultants, sessions, users, verificationTokens } from "@/db/schema";

const isProductionBuild = process.env.NEXT_PHASE === "phase-production-build";
const emailServer = process.env.EMAIL_SERVER?.trim() || (isProductionBuild ? "smtp://localhost:1025" : undefined);
const emailFrom = process.env.EMAIL_FROM?.trim() || (isProductionBuild ? "disas@example.local" : undefined);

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

      const bootstrapAdminEmail = process.env.INITIAL_ADMIN_EMAIL?.trim().toLowerCase();
      if (bootstrapAdminEmail && user.email?.toLowerCase() === bootstrapAdminEmail && user.id) {
        await db.update(users).set({ role: "admin" }).where(eq(users.id, user.id));
        (user as typeof user & { role?: string }).role = "admin";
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
  events: {
    // A first-time email sign-in creates the app user. Give that account a
    // linked consultant record too, so later profile and workflow APIs have a
    // stable person row to scope against.
    async createUser({ user }) {
      if (!user.id) return;

      const bootstrapAdminEmail = process.env.INITIAL_ADMIN_EMAIL?.trim().toLowerCase();
      if (bootstrapAdminEmail && user.email?.toLowerCase() === bootstrapAdminEmail) {
        await db.update(users).set({ role: "admin" }).where(eq(users.id, user.id));
      }
      await db
        .insert(consultants)
        .values({ userId: user.id, jobTitle: "Lynchpin" })
        .onConflictDoNothing({ target: consultants.userId });
    },
  },
  pages: {
    signIn: "/login",
    verifyRequest: "/check-email",
  },
});
