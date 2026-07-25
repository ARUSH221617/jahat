import type { NextAuthConfig } from "next-auth";
import { NextResponse } from "next/server";

export const authConfig = {
  providers: [],
  callbacks: {
    jwt({ token, user }) {
      if (user) {
        token.id = user.id;
        token.mobile = user.mobile;
        token.role = user.role;
      }
      return token;
    },
    session({ session, token }) {
      if (session.user) {
        session.user.id = token.id as string;
        session.user.mobile = token.mobile as string;
        session.user.role = token.role as string;
      }
      return session;
    },
    authorized({ auth, request: { nextUrl } }) {
      const isLoggedIn = !!auth?.user;
      const isAdmin = auth?.user?.role === "admin" || auth?.user?.role === "ADMIN";
      const isSuperWriter = auth?.user?.role === "SUPER_WRITER" || auth?.user?.role === "super_writer";
      const isWriter = auth?.user?.role === "WRITER" || auth?.user?.role === "writer";
      const isAgent = auth?.user?.role === "agent" || auth?.user?.role === "AGENT";
      const isOnAdmin = nextUrl.pathname.startsWith("/admin");
      const isOnChat = nextUrl.pathname.startsWith("/chat");
      const isOnAuthPage = nextUrl.pathname === "/login" || nextUrl.pathname === "/register";
      const isOnAdminApi = nextUrl.pathname.startsWith("/api/admin");

      // Admin API protection
      if (isOnAdminApi) {
          const isAllowedAdminApi = isAdmin || ((isSuperWriter || isWriter) && nextUrl.pathname.startsWith("/api/admin/blog"));
          if (!isLoggedIn || !isAllowedAdminApi) {
              return false; // Returns 401
          }
          return true;
      }

      // Admin Pages protection
      if (isOnAdmin) {
        if (!isLoggedIn) {
          return false; // Redirects to login
        }
        const isAllowedAdminPage = isAdmin || ((isSuperWriter || isWriter) && nextUrl.pathname.startsWith("/admin/blog"));
        if (!isAllowedAdminPage) {
          return Response.redirect(new URL("/", nextUrl));
        }
        return true;
      }

      // Chat Page protection
      if (isOnChat) {
        if (!isLoggedIn) {
          return false; // Redirects to login
        }
        if (!isAdmin && !isAgent) {
          return Response.redirect(new URL("/", nextUrl));
        }
        return true;
      }

      // Auth pages redirection (login/register)
      if (isOnAuthPage) {
        if (isLoggedIn) {
          if (isAdmin) {
             return Response.redirect(new URL("/admin", nextUrl));
          }
          return Response.redirect(new URL("/", nextUrl));
        }
        return true;
      }

      return true;
    },
  },
  pages: {
    signIn: "/login",
  },
} satisfies NextAuthConfig;

