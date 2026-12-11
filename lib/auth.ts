import NextAuth from "next-auth";
import Facebook from "next-auth/providers/facebook";
import Google from "next-auth/providers/google";
import Credentials from "next-auth/providers/credentials";
import { PrismaAdapter } from "@auth/prisma-adapter";
import bcrypt from "bcrypt";
import prisma from "@/lib/prisma";

export const { handlers, signIn, signOut, auth } = NextAuth({
  adapter: PrismaAdapter(prisma),
  session: {
    strategy: "jwt",
    maxAge: 60 * 60,
  },
  jwt: {
    maxAge: 60 * 60, // same — optional but recommended
  },
  providers: [
    Google({
      clientId: process.env.AUTH_GOOGLE_ID,
      clientSecret: process.env.AUTH_GOOGLE_SECRET,
      allowDangerousEmailAccountLinking: true,
      profile(profile) {
        return {
          name: profile.name,
          email: profile.email,
          image: profile.picture,
          role: "CUSTOMER",
          isActive: true,
        };
      },
    }),
    Facebook({
      clientId: process.env.FACEBOOK_CLIENT_ID,
      clientSecret: process.env.FACEBOOK_CLIENT_SECRET,
      allowDangerousEmailAccountLinking: true,
      profile(profile) {
        return {
          name: profile.name,
          email: profile.email,
          image: profile.picture.data.url,
          role: "CUSTOMER",
          isActive: true,
        };
      },
    }),
    Credentials({
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        const email = credentials?.email as string;
        const password = credentials?.password as string;

        if (!email || !password) {
          throw new Error("Both email and password are required");
        }

        //  Use `findUnique` safely
        const user = await prisma.user.findUnique({
          where: { email: email },
        });

        if (!user || !user.password) {
          return null;
        }

        if (!user.isActive) {
          throw new Error(
            "Your account has been deactivated. Please contact support for assistance."
          );
        }

        //  Check for email verification - ONLY for CUSTOMER role, not ADMIN
        if (user.role === "CUSTOMER" && !user.emailVerified) {
          throw new Error("EmailNotVerified"); // custom error
        }

        const isValid = await bcrypt.compare(password, user.password);
        if (!isValid) {
          return null;
        }

        return {
          id: user.id,
          name: user.name,
          email: user.email,
          phone: user.phone,
          role: user.role,
          image: user.image,
        };
      },
    }),
  ],
  callbacks: {
    async signIn({ user, account, profile }) {
      console.log("[auth signIn] user:", user);
      console.log("[auth signIn] account:", account
        ? {
            ...account,
            access_token: account.access_token ? "[REDACTED]" : account.access_token,
            refresh_token: account.refresh_token ? "[REDACTED]" : account.refresh_token,
            id_token: account.id_token ? "[REDACTED]" : account.id_token,
          }
        : account);
      console.log("[auth signIn] profile:", profile);

      if (!user.email) return true; // Should not happen, but as a safeguard.
      const dbUser = await prisma.user.findUnique({
        where: { email: user.email },
      });

      if (dbUser?.isActive === false) {
        console.log("[auth signIn] denied: account is inactive", {
          email: user.email,
          role: dbUser.role,
        });
        return false;
      }

      console.log("[auth signIn] allowed", {
        email: user.email,
        accountFound: dbUser !== null,
        isActive: dbUser?.isActive,
      });
      return true;
    },
    async jwt({ token, user }) {
      const now = Math.floor(Date.now() / 1000);
      const maxAge = 60 * 60; // 1 hour
      const refreshInterval = 5 * 60;

      // Initial sign-in
      if (user) {
        token.id = user.id;
        if (user.email) token.email = user.email;
        token.name = user.name;
        token.image = user.image;
        token.exp = now + maxAge;
      }

      // If the token is expired, invalidate it.
      if (token.exp && now > (token.exp as number)) {
        return null;
      }

      const lastChecked =
        typeof token.lastChecked === "number" ? token.lastChecked : 0;
      if (
        !user &&
        typeof token.id === "string" &&
        token.isActive === true &&
        now - lastChecked < refreshInterval
      ) {
        token.exp = now + maxAge;
        return token;
      }

      // Resolve the canonical user record so Prisma role changes reach the token.
      let dbUser = typeof token.id === "string"
        ? await prisma.user.findUnique({
            where: { id: token.id },
            select: {
              id: true,
              email: true,
              name: true,
              role: true,
              image: true,
              isActive: true,
            },
          })
        : null;

      if (!dbUser && token.email) {
        dbUser = await prisma.user.findUnique({
          where: { email: token.email },
          select: {
            id: true,
            email: true,
            name: true,
            role: true,
            image: true,
            isActive: true,
          },
        });
      }

      // If user not found or is inactive, invalidate the session.
      if (!dbUser || !dbUser.isActive) {
        return null;
      }

      // Update token with fresh data from the database
      token.id = dbUser.id;
      token.email = dbUser.email;
      token.name = dbUser.name;
      token.role = dbUser.role;
      token.image = dbUser.image ?? undefined;
      token.isActive = dbUser.isActive;
      token.lastChecked = now;
      // Extend the session expiration on activity
      token.exp = now + maxAge;

      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        if (typeof token.id === "string") session.user.id = token.id;
        if (token.email) session.user.email = token.email;
        if (token.name) session.user.name = token.name;
        if (
          token.role === "ADMIN" ||
          token.role === "CUSTOMER" ||
          token.role === "DELIVERY"
        ) {
          session.user.role = token.role;
        }
        session.user.image =
          typeof token.image === "string" ? token.image : null;
      }
      return session;
    },
  },
  pages: {
    signIn: "/login",
  },
});
