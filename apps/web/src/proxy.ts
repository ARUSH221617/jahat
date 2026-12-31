import { type NextRequest, NextResponse } from "next/server";
import { getToken } from "next-auth/jwt";
import { guestRegex, isDevelopmentEnvironment } from "@/lib/constants";
import { getPermissions } from "@/lib/permissions";
import type { PermissionKey } from "@/lib/permissions";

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

  const secret = process.env.NEXTAUTH_SECRET || process.env.AUTH_SECRET;

  // Try both secureCookie true and false to ensure we find the cookie regardless of protocol or environment
  let token = await getToken({
    req: request,
    secret,
    secureCookie: true,
  });

  if (!token) {
    token = await getToken({
      req: request,
      secret,
      secureCookie: false,
    });
  }

  const isGuest = token?.mobile
    ? guestRegex.test(token.mobile as string)
    : false;
  const isLoggedIn = !!token && !isGuest;

  // 1. Check if the user is visiting a public auth page
  const isAuthPage = ["/login", "/register"].includes(pathname);

  // 2. Define protected paths that require login
  const protectedPaths = ["/cart/checkout", "/dashboard", "/learn", "/chat", "/admin"];
  const isProtectedPage = protectedPaths.some((path) =>
    pathname.startsWith(path),
  );

  const isMediaApi = pathname.startsWith("/api/media");

  const isOnAdmin = pathname.startsWith("/admin");
  const isOnAdminApi = pathname.startsWith("/api/admin");
  const isOnChat = pathname.startsWith("/chat");

  const role = (token?.role as string)?.toUpperCase();
  const isAdmin = role === "ADMIN";
  const isAgent = role === "AGENT";

  // 3. Check if the user is visiting a sign-out page
  const isSignOutPage =
    ["/signout", "/sign-out", "/logout"].includes(pathname) ||
    (pathname === "/api/auth/signout" && request.method === "GET");

  // 4. If they are not logged in (or are a guest) and try to access the sign out page, redirect to login
  if (!isLoggedIn && isSignOutPage) {
    return NextResponse.redirect(new URL("/login", request.url));
  }

  // 5. If they are not logged in at all and try to access a protected page or API, reject/redirect
  if (!token || (isGuest && (pathname === "/learn" || pathname.startsWith("/learn/")))) {
    if (
      pathname.startsWith("/api/protected") ||
      pathname.startsWith("/api/user") ||
      pathname.startsWith("/api/admin")
    ) {
      return new NextResponse("Unauthorized", { status: 401 });
    }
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

  // 7. Role-based checks using dynamic permissions
  if (isOnAdminApi || isOnAdmin) {
    if (isAdmin) {
      // Admin always passes
    } else if (isAgent) {
      // Agent only gets chat
      if (isOnAdminApi || isOnAdmin) {
        return isOnAdminApi
          ? new NextResponse("Unauthorized", { status: 401 })
          : NextResponse.redirect(new URL("/", request.url));
      }
    } else if (role) {
      // WRITER / SUPER_WRITER — check dynamic permissions
      const perms = await getPermissions(request.cookies.get("token")?.value);
      const rolePerms = perms[role] || {};

      const hasPerm = (key: PermissionKey) => rolePerms[key] === true;

      const allowed = isRouteAllowed(pathname, isOnAdminApi, hasPerm, request.method);
      if (!allowed) {
        return isOnAdminApi
          ? new NextResponse("Unauthorized", { status: 401 })
          : NextResponse.redirect(new URL("/", request.url));
      }
    } else {
      return isOnAdminApi
        ? new NextResponse("Unauthorized", { status: 401 })
        : NextResponse.redirect(new URL("/", request.url));
    }
  }

  if (isOnChat) {
    if (!isAdmin && !isAgent) {
      return NextResponse.redirect(new URL("/", request.url));
    }
  }

  const requestHeaders = new Headers(request.headers);
  if (token?.id) {
    requestHeaders.set("x-user-id", token.id as string);
  }
  if (token?.role) {
    requestHeaders.set("x-user-role", token.role as string);
  }

  return NextResponse.next({
    request: {
      headers: requestHeaders,
    },
  });
}

function isRouteAllowed(
  pathname: string,
  isApi: boolean,
  hasPerm: (key: PermissionKey) => boolean,
  method?: string,
): boolean {
  // Dashboard page always allowed for any staff role
  if (pathname === "/admin" || pathname === "/admin/") return true;
  if (pathname === "/api/admin/dashboard") return true;

  // Blog routes
  if (isApi && pathname.startsWith("/api/admin/blog/actions/")) {
    return hasPerm("blog.approveActions");
  }
  if (
    isApi &&
    (pathname === "/api/admin/blog/actions" ||
      pathname === "/api/admin/blog/actions/")
  ) {
    return (
      hasPerm("blog.approveActions") ||
      hasPerm("blog.create") ||
      hasPerm("blog.edit")
    );
  }
  if (isApi && pathname.startsWith("/api/admin/blog")) {
    return hasPerm("blog.create") || hasPerm("blog.edit");
  }
  if (!isApi && pathname.startsWith("/admin/blog/actions")) {
    return hasPerm("blog.approveActions");
  }
  if (!isApi && pathname.startsWith("/admin/blog")) {
    return hasPerm("blog.create") || hasPerm("blog.edit");
  }

  // Categories (used by blog form)
  if (pathname.startsWith("/api/admin/categories")) {
    return hasPerm("blog.create") || hasPerm("blog.edit");
  }

  // Media
  if (
    pathname.startsWith("/api/admin/media") ||
    pathname.startsWith("/admin/media")
  ) {
    return hasPerm("media.access");
  }

  // Courses & Lessons Studio
  if (
    pathname.startsWith("/api/admin/courses") ||
    pathname.startsWith("/admin/courses") ||
    pathname.startsWith("/api/admin/roadmaps") ||
    pathname.startsWith("/admin/roadmaps") ||
    pathname.startsWith("/api/admin/lessons") ||
    pathname.startsWith("/admin/lessons") ||
    pathname.startsWith("/api/admin/content-categories") ||
    pathname.startsWith("/api/admin/product-tags") ||
    pathname.startsWith("/api/admin/course-grades") ||
    pathname.startsWith("/admin/grades")
  ) {
    return hasPerm("courses.access");
  }

  // Global View Analytics
  if (
    pathname.startsWith("/api/admin/views") ||
    pathname.startsWith("/admin/analytics/views")
  ) {
    return hasPerm("courses.access") || hasPerm("settings.access");
  }

  // Exams & Grading Studio
  if (
    pathname.startsWith("/api/admin/exams") ||
    pathname.startsWith("/admin/exams")
  ) {
    return hasPerm("exams.access");
  }

  // Admin Global Search
  if (pathname.startsWith("/api/admin/search")) {
    return (
      hasPerm("blog.create") ||
      hasPerm("blog.edit") ||
      hasPerm("courses.access") ||
      hasPerm("exams.access") ||
      hasPerm("users.access") ||
      hasPerm("products.access") ||
      hasPerm("settings.access")
    );
  }

  // Achievements & badges
  if (
    pathname.startsWith("/api/admin/achievements") ||
    pathname.startsWith("/admin/achievements")
  ) {
    return hasPerm("achievements.access");
  }

  // Books
  if (
    pathname.startsWith("/api/admin/books") ||
    pathname.startsWith("/admin/books") ||
    pathname.startsWith("/api/admin/content-categories")
  ) {
    return hasPerm("books.access");
  }

  // Podcasts
  if (
    pathname.startsWith("/api/admin/podcasts") ||
    pathname.startsWith("/admin/podcasts") ||
    pathname.startsWith("/api/admin/content-categories")
  ) {
    return hasPerm("podcasts.access");
  }

  // Products
  if (
    pathname.startsWith("/api/admin/products") ||
    pathname.startsWith("/admin/products") ||
    pathname.startsWith("/api/admin/content-categories") ||
    pathname.startsWith("/api/admin/product-tags")
  ) {
    return hasPerm("products.access");
  }

  // Coupons
  if (
    pathname.startsWith("/api/admin/coupons") ||
    pathname.startsWith("/admin/coupons")
  ) {
    return hasPerm("coupons.access");
  }

  // Transactions
  if (
    pathname.startsWith("/api/admin/transactions") ||
    pathname.startsWith("/admin/transactions")
  ) {
    return hasPerm("transactions.access");
  }

  // Users
  if (
    pathname.startsWith("/api/admin/users") ||
    pathname.startsWith("/admin/users")
  ) {
    return hasPerm("users.access");
  }

  // Notifications
  if (
    pathname.startsWith("/api/admin/notifications") ||
    pathname.startsWith("/admin/notifications")
  ) {
    return hasPerm("notifications.access");
  }

  // Contacts
  if (
    pathname.startsWith("/api/admin/contacts") ||
    pathname.startsWith("/admin/contacts")
  ) {
    return hasPerm("contacts.access");
  }

  // Testimonials
  if (
    pathname.startsWith("/api/admin/testimonials") ||
    pathname.startsWith("/admin/testimonials")
  ) {
    return hasPerm("testimonials.access");
  }

  // Backups & Disaster Recovery (Samsung One UI 6.x Cockpit)
  if (
    pathname.startsWith("/admin/settings/backups") ||
    pathname.startsWith("/api/admin/backups")
  ) {
    if (pathname.includes("/dr-drill")) {
      return hasPerm("backups.drill") || hasPerm("settings.access");
    }
    if (pathname.includes("/restore")) {
      return hasPerm("backups.restore") || hasPerm("settings.access");
    }
    if (pathname.includes("/custom-check") || method === "POST") {
      return (
        hasPerm("backups.create") ||
        hasPerm("settings.access")
      );
    }
    return hasPerm("backups.view") || hasPerm("settings.access");
  }

  // Settings & Permissions
  if (
    pathname.startsWith("/api/admin/settings") ||
    pathname.startsWith("/admin/settings") ||
    pathname.startsWith("/api/admin/permissions")
  ) {
    return hasPerm("settings.access");
  }

  // Certificates
  if (pathname.startsWith("/api/admin/certificates")) {
    return hasPerm("courses.access") || hasPerm("users.access");
  }

  // Comments
  if (pathname.startsWith("/api/admin/comments")) {
    return hasPerm("blog.edit") || hasPerm("blog.create");
  }

  // AI Fill & Generate Image & Generate SVG
  // Biome Studio scoped model discovery
  if (
    pathname.startsWith("/api/admin/ai-fill") ||
    pathname.startsWith("/api/admin/generate-image") ||
    pathname.startsWith("/api/admin/generate-svg") ||
    pathname.startsWith("/api/admin/ai/biome-models")
  ) {
    return (
      hasPerm("blog.create") ||
      hasPerm("blog.edit") ||
      hasPerm("courses.access") ||
      hasPerm("books.access") ||
      hasPerm("podcasts.access") ||
      hasPerm("products.access") ||
      hasPerm("testimonials.access")
    );
  }

  // Presets, AI Hub, Planner & Memory Routes
  if (
    pathname.startsWith("/api/admin/presets") ||
    pathname.startsWith("/admin/presets") ||
    pathname.startsWith("/api/admin/ai") ||
    pathname.startsWith("/admin/ai") ||
    pathname.startsWith("/api/admin/planner") ||
    pathname.startsWith("/admin/planner") ||
    pathname.startsWith("/api/admin/memory") ||
    pathname.startsWith("/admin/memory")
  ) {
    return (
      hasPerm("blog.create") ||
      hasPerm("blog.edit") ||
      hasPerm("settings.access")
    );
  }

  return false;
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
