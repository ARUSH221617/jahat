import { type NextRequest, NextResponse } from "next/server";
import { getToken } from "next-auth/jwt";
import { guestRegex, isDevelopmentEnvironment } from "@/lib/constants";

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  /*
   * Playwright starts the dev server and requires a 200 status to
   * begin the tests, so this ensures that the tests can start
   */
  if (pathname.startsWith("/ping")) {
    return new Response("pong", { status: 200 });
  }

  // Allow all NextAuth internal routing to bypass middleware checks, except GET requests to signout
  if (
    pathname.startsWith("/api/auth") &&
    !(pathname === "/api/auth/signout" && request.method === "GET")
  ) {
    return NextResponse.next();
  }

  const token = await getToken({
    req: request,
    secret: process.env.JWT_SECRET,
    secureCookie: !isDevelopmentEnvironment,
  });

  const isGuest = token?.mobile
    ? guestRegex.test(token.mobile as string)
    : false;
  const isLoggedIn = !!token && !isGuest;

  // 1. Check if the user is visiting a public auth page
  const isAuthPage = ["/login", "/register"].includes(pathname);

  // 2. Define protected paths that require login
  const protectedPaths = ["/cart/checkout", "/dashboard", "/chat", "/admin"];
  const isProtectedPage = protectedPaths.some((path) =>
    pathname.startsWith(path),
  );
  
  const isMediaApi = pathname.startsWith("/api/media");

  const isOnAdmin = pathname.startsWith("/admin");
  const isOnAdminApi = pathname.startsWith("/api/admin");
  const isOnChat = pathname.startsWith("/chat");
  
  const role = (token?.role as string)?.toUpperCase();
  const isAdmin = role === "ADMIN";
  const isSuperWriter = role === "SUPER_WRITER";
  const isWriter = role === "WRITER";
  const isAgent = role === "AGENT";

  // 3. Check if the user is visiting a sign-out page
  const isSignOutPage =
    ["/signout", "/sign-out", "/logout"].includes(pathname) ||
    (pathname === "/api/auth/signout" && request.method === "GET");

  // 4. If they are not logged in (or are a guest) and try to access the sign out page, redirect to login
  if (!isLoggedIn && isSignOutPage) {
    return NextResponse.redirect(new URL("/login", request.url));
  }

  // 5. If they are not logged in at all and try to access a protected page, redirect to login
  if (!token) {
    if (isMediaApi && request.method !== "GET") {
      return new NextResponse("Unauthorized", { status: 401 });
    }
    if (isProtectedPage) {
      const redirectUrl = encodeURIComponent(request.url);
      return NextResponse.redirect(
        new URL(
          `/login?redirectUrl=${redirectUrl}&message=auth_required`,
          request.url,
        ),
      );
    }
    return NextResponse.next();
  }

  // 6. If they ARE logged in, redirect away from login/register to home
  if (isLoggedIn && isAuthPage) {
    if (isAdmin) {
      return NextResponse.redirect(new URL("/admin", request.url));
    }
    return NextResponse.redirect(new URL("/", request.url));
  }

  // 7. Role-based checks
  if (isOnAdminApi) {
    const isAllowedAdminApi = isAdmin || ((isSuperWriter || isWriter) && (pathname.startsWith("/api/admin/blog") || pathname.startsWith("/api/admin/categories") || pathname.startsWith("/api/admin/media") || pathname === "/api/admin/dashboard"));
    if (!isAllowedAdminApi) {
      return new NextResponse("Unauthorized", { status: 401 });
    }
  }

  if (isOnAdmin) {
    const isAllowedAdminPage = isAdmin || ((isSuperWriter || isWriter) && (pathname.startsWith("/admin/blog") || pathname === "/admin" || pathname === "/admin/" || pathname.startsWith("/admin/media")));
    if (!isAllowedAdminPage) {
      return NextResponse.redirect(new URL("/", request.url));
    }
  }

  if (isOnChat) {
    if (!isAdmin && !isAgent) {
      return NextResponse.redirect(new URL("/", request.url));
    }
  }

  
  const requestHeaders = new Headers(request.headers);
  if (token?.id) {
    requestHeaders.set('x-user-id', token.id as string);
  }
  if (token?.role) {
    requestHeaders.set('x-user-role', token.role as string);
  }

  return NextResponse.next({
    request: {
      headers: requestHeaders,
    },
  });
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



