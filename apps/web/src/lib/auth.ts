import NextAuth from "next-auth";
import { PrismaAdapter } from "@next-auth/prisma-adapter";
import { db } from "@/lib/db";
import CredentialsProvider from "next-auth/providers/credentials";
import { authConfig } from "./auth.config";

export const {
  handlers: { GET, POST },
  auth,
  signIn,
  signOut,
} = NextAuth({
  ...authConfig,
  trustHost: true,
  adapter: PrismaAdapter(db),
  session: { strategy: "jwt", maxAge: 24 * 60 * 60 },
  secret: process.env.AUTH_SECRET || process.env.NEXTAUTH_SECRET || process.env.JWT_SECRET,
  callbacks: {
    ...authConfig.callbacks,

    async jwt({ token, user }) {
      if (user) {
        token.id = user.id;
        token.mobile = (user as any).mobile;
        token.role = (user as any).role;
      }
      return token;
    },

    async session({ session, token }) {
      if (session.user) {
        session.user.id = token.id as string;
        session.user.role = token.role as string;
        session.user.mobile = token.mobile as string;
      }
      return session;
    },
  },
  providers: [
    CredentialsProvider({
      id: "otp",
      name: "OTP",
      credentials: {
        mobile: { label: "Mobile", type: "tel" },
        code: { label: "OTP Code", type: "text" },
      },
      async authorize(credentials) {
        if (!credentials?.mobile || !credentials?.code) {
          return null;
        }

        const mobile = credentials.mobile as string;
        const code = parseInt(credentials.code as string, 10);

        try {
          const { AuthService } = await import("@/services/AuthService");
          const result = await AuthService.verifyOtp(mobile, code);

          if (!result.success || !result.user) {
            return null;
          }

          return {
            id: result.user.id.toString(),
            mobile: result.user.mobile,
            role: result.user.role,
          };
        } catch (error) {
          console.error("[AUTH] OTP authorization error:", error);
          return null;
        }
      },
    }),
  ],
});