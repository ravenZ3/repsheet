import { PrismaAdapter } from "@next-auth/prisma-adapter"
import prisma from "@/lib/prisma"
import GitHubProvider from "next-auth/providers/github"
import GoogleProvider from "next-auth/providers/google"
import CredentialsProvider from "next-auth/providers/credentials"
import { type NextAuthOptions } from "next-auth"
import type { AdapterUser } from "next-auth/adapters"
import bcrypt from "bcryptjs"
import { limit } from "@/lib/rateLimit"
import { env } from "@/lib/env"
import { NEW_USER_DAILY_LIMIT } from "@/lib/limits"

export const authOptions: NextAuthOptions = {
  adapter: {
    ...PrismaAdapter(prisma),
    createUser: (data: Omit<AdapterUser, "id">) =>
      prisma.user.create({ data: { ...data, dailyReviewLimit: NEW_USER_DAILY_LIMIT } }) as Promise<AdapterUser>,
  },
  providers: [
    GitHubProvider({
      clientId: env().GITHUB_ID,
      clientSecret: env().GITHUB_SECRET,
      // GitHub Apps (unlike classic OAuth Apps) send an `iss` param on the
      // callback; openid-client requires a matching issuer to be configured
      // or it throws "issuer must be configured on the issuer".
      issuer: "https://github.com/login/oauth",
    }),
    GoogleProvider({
      clientId: env().GOOGLE_CLIENT_ID,
      clientSecret: env().GOOGLE_CLIENT_SECRET,
    }),
    CredentialsProvider({
      name: "Credentials",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" }
      },
      async authorize(credentials) {
        if (!credentials?.email || !credentials?.password) {
          throw new Error("Missing email or password");
        }
        // Throttle per email: bcrypt makes each attempt expensive, and
        // unthrottled tries are a brute-force / enumeration vector.
        const limited = await limit(`login:${credentials.email.toLowerCase()}`, 5, 60_000);
        if (!limited.ok) {
          throw new Error("Too many login attempts. Try again shortly.");
        }
        const user = await prisma.user.findUnique({
          where: { email: credentials.email },
          select: { id: true, password: true },
        });
        if (!user || !user.password) {
          throw new Error("Invalid credentials");
        }
        const isValid = await bcrypt.compare(credentials.password, user.password);
        if (!isValid) {
          throw new Error("Invalid credentials");
        }
        return { id: user.id };
      }
    }),
  ],

  // Copy the user id onto the JWT (and from there onto the session) so API
  // routes can authorize by session.user.id.
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.id = user.id;
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.id = token.id as string;
      }
      return session;
    },
  },

  secret: env().NEXTAUTH_SECRET,
  session: {
    strategy: "jwt",
  },
  pages: {
    signIn: "/login",
  },
}
