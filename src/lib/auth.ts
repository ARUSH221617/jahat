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
  adapter: PrismaAdapter(db),
  session: { strategy: "jwt" }, // JWT is correct here, as database sessions don't run at the edge
  secret: process.env.NEXTAUTH_SECRET || process.env.JWT_SECRET,
  callbacks: {
    ...authConfig.callbacks,

    // 1. Capture user information on initial login and save it to the JWT token
    async jwt({ token, user }) {
      if (user) {
        token.id = user.id;
        token.mobile = (user as any).mobile;
        token.role = (user as any).role;
      }
      return token;
    },

    // 2. Pass those captured JWT values into the Session object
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
          console.log("[AUTH] Missing credentials:", {
            mobile: !!credentials?.mobile,
            code: !!credentials?.code,
          });
          return null;
        }

        const mobile = credentials.mobile as string;
        const code = parseInt(credentials.code as string, 10);

        console.log("[AUTH] Attempting OTP verification:", { mobile, code });

        try {
          // ponytail: call AuthService.verifyOtp directly to avoid HTTP loopback in serverless/Vercel
          const { AuthService } = await import("@/services/AuthService");
          const result = await AuthService.verifyOtp(mobile, code);

          if (!result.success || !result.user) {
            console.log("[AUTH] OTP verification failed:", result);
            return null;
          }

          console.log("[AUTH] OTP verification successful, user:", result.user);

          // Return values mapped to your JWT callback requirements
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
