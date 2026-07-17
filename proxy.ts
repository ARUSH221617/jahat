import { type NextRequest, NextResponse } from "next/server";
import { getToken } from "next-auth/jwt";
import { guestRegex, isDevelopmentEnvironment } from "./src/lib/constants";

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  /*
   * Playwright starts the dev server and requires a 200 status to
   * begin the tests, so this ensures that the tests can start
   */
  if (pathname.startsWith("/ping")) {
    return new Response("pong", { status: 200 });
  }

  // Allow all NextAuth internal routing to bypass middleware checks
  if (pathname.startsWith("/api/auth")) {
    return NextResponse.next();
  }

  const token = await getToken({
    req: request,
    secret: process.env.NEXTAUTH_SECRET,
    secureCookie: !isDevelopmentEnvironment,
  });

  // 1. Check if the user is visiting an public auth page
  const isAuthPage = ["/login", "/register"].includes(pathname);

  // 2. Define protected paths that require login
  const protectedPaths = ["/cart/checkout", "/dashboard", "/chat", "/admin"];
  const isProtectedPage = protectedPaths.some((path) => pathname.startsWith(path));

  // 3. If they are not logged in and try to access a protected page, redirect to login
  if (!token) {
    if (isProtectedPage) {
      const redirectUrl = encodeURIComponent(request.url);
      return NextResponse.redirect(
        new URL(`/login?redirectUrl=${redirectUrl}&message=auth_required`, request.url),
      );
    }
    return NextResponse.next();
  }

  // 4. If they ARE logged in, redirect away from login/register to home
  if (token && isAuthPage) {
    return NextResponse.redirect(new URL("/", request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/",
    "/chat/:id",
    "/api/:path*",
    "/login",
    "/register",

    /*
     * Match all request paths except for the ones starting with:
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico, sitemap.xml, robots.txt (metadata files)
     */
    "/((?!_next/static|_next/image|favicon.ico|sitemap.xml|robots.txt).*)",
  ],
};
