/** @jest-environment node */

import { NextRequest } from "next/server";

jest.mock("@/lib/redis", () => ({
  redis: {
    incr: jest.fn(),
    expire: jest.fn(),
  },
}));

jest.mock("@/services/AuthService", () => ({
  AuthService: {
    sendOtp: jest.fn(),
    verifyOtp: jest.fn(),
  },
}));

const mockCookieDelete = jest.fn();
jest.mock("next/headers", () => ({
  cookies: jest.fn(async () => ({
    delete: mockCookieDelete,
    get: jest.fn(),
  })),
}));

jest.mock("@/lib/auth", () => ({
  auth: jest.fn(),
  signOut: jest.fn(),
}));

jest.mock("next-auth/jwt", () => ({
  getToken: jest.fn(),
}));

import { sanitizeRedirectUrl } from "@/lib/auth/redirect";
import {
  getDefaultPermissions,
  hasPermission,
  invalidatePermissionsCache,
} from "@/lib/permissions";
import { POST as sendOtpPost } from "@/app/api/auth/send-otp/route";
import { POST as verifyOtpPost } from "@/app/api/auth/verify-otp/route";
import { POST as logoutPost } from "@/app/api/auth/logout/route";
import { proxy } from "@/proxy";
import { redis } from "@/lib/redis";
import { AuthService } from "@/services/AuthService";
import { signOut } from "@/lib/auth";
import { getToken } from "next-auth/jwt";

describe("sanitizeRedirectUrl", () => {
  it("allows safe internal relative paths and preserves query strings", () => {
    expect(sanitizeRedirectUrl("/dashboard")).toBe("/dashboard");
    expect(sanitizeRedirectUrl("/courses/1?a=2")).toBe("/courses/1?a=2");
    expect(sanitizeRedirectUrl("  /cart/checkout  ")).toBe("/cart/checkout");
  });

  it("rejects open redirects, protocol-relative, backslash tricks, schemes, and control chars", () => {
    expect(sanitizeRedirectUrl("//evil.com")).toBe("/dashboard");
    expect(sanitizeRedirectUrl("https://evil.com")).toBe("/dashboard");
    expect(sanitizeRedirectUrl("/\\evil.com")).toBe("/dashboard");
    expect(sanitizeRedirectUrl("javascript:alert(1)")).toBe("/dashboard");
    expect(sanitizeRedirectUrl("/javascript:alert(1)")).toBe("/dashboard");
    expect(sanitizeRedirectUrl("/dashboard\nLocation:https://evil.com")).toBe(
      "/dashboard"
    );
    expect(sanitizeRedirectUrl(null, "/home")).toBe("/home");
  });
});

describe("permissions fallback & role checks", () => {
  const originalFetch = global.fetch;

  beforeEach(() => {
    invalidatePermissionsCache();
    global.fetch = jest
      .fn()
      .mockRejectedValue(new Error("Core API offline")) as unknown as typeof fetch;
  });

  afterEach(() => {
    global.fetch = originalFetch;
  });

  it("returns default permission matrix with ADMIN vs WRITER boundaries", () => {
    const defaults = getDefaultPermissions();
    expect(defaults.ADMIN["users.access"]).toBe(true);
    expect(defaults.ADMIN["blog.needsApproval"]).toBe(false);
    expect(defaults.WRITER["blog.create"]).toBe(true);
    expect(defaults.WRITER["blog.needsApproval"]).toBe(true);
    expect(defaults.WRITER["users.access"]).toBe(false);
  });

  it("falls back cleanly to default matrix when Core API is unreachable", async () => {
    await expect(hasPermission("ADMIN", "users.access")).resolves.toBe(true);
    await expect(hasPermission("ADMIN", "blog.needsApproval")).resolves.toBe(
      false
    );
    await expect(hasPermission("WRITER", "blog.create")).resolves.toBe(true);
    await expect(hasPermission("WRITER", "users.access")).resolves.toBe(false);
  });
});

describe("POST /api/auth/send-otp", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("returns 400 when mobile is missing or invalid", async () => {
    const missingReq = new NextRequest("http://localhost:3000/api/auth/send-otp", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-forwarded-for": "10.0.0.1",
      },
      body: JSON.stringify({}),
    });
    const missingRes = await sendOtpPost(missingReq);
    expect(missingRes.status).toBe(400);

    const invalidReq = new NextRequest("http://localhost:3000/api/auth/send-otp", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-forwarded-for": "10.0.0.2",
      },
      body: JSON.stringify({ mobile: "12345" }),
    });
    const invalidRes = await sendOtpPost(invalidReq);
    expect(invalidRes.status).toBe(400);
    expect(AuthService.sendOtp).not.toHaveBeenCalled();
  });

  it("normalizes Persian digits and invokes AuthService.sendOtp", async () => {
    (redis.incr as jest.Mock).mockResolvedValue(1);
    (redis.expire as jest.Mock).mockResolvedValue(1);
    (AuthService.sendOtp as jest.Mock).mockResolvedValue({
      success: true,
      message: "OTP sent",
    });

    const req = new NextRequest("http://localhost:3000/api/auth/send-otp", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-forwarded-for": "10.0.0.3",
      },
      body: JSON.stringify({ mobile: "۰۹۱۲۳۴۵۶۷۸۹", flow: "login" }),
    });

    const res = await sendOtpPost(req);
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(data).toEqual({ success: true, message: "OTP sent" });
    expect(AuthService.sendOtp).toHaveBeenCalledWith("09123456789", "login");
  });

  it("falls back to in-memory rate limit and returns 429 on 4th request when Redis throws", async () => {
    (redis.incr as jest.Mock).mockRejectedValue(new Error("Redis offline"));
    (AuthService.sendOtp as jest.Mock).mockResolvedValue({ success: true });

    const ip = "10.0.99.4";
    const mobile = "09129990044";

    for (let i = 0; i < 3; i++) {
      const req = new NextRequest("http://localhost:3000/api/auth/send-otp", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-forwarded-for": ip,
        },
        body: JSON.stringify({ mobile }),
      });
      const res = await sendOtpPost(req);
      expect(res.status).toBe(200);
    }

    const fourthReq = new NextRequest(
      "http://localhost:3000/api/auth/send-otp",
      {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-forwarded-for": ip,
        },
        body: JSON.stringify({ mobile }),
      }
    );
    const fourthRes = await sendOtpPost(fourthReq);
    const body = await fourthRes.json();

    expect(fourthRes.status).toBe(429);
    expect(body.retryAfterSeconds).toBe(300);
    expect(AuthService.sendOtp).toHaveBeenCalledTimes(3);
  });
});

describe("POST /api/auth/verify-otp", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("returns 400 when mobile or code is missing", async () => {
    const req = new NextRequest("http://localhost:3000/api/auth/verify-otp", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ mobile: "09123456789" }),
    });
    const res = await verifyOtpPost(req);
    expect(res.status).toBe(400);
  });

  it("returns 200 with { success: true } on valid preVerify", async () => {
    (AuthService.verifyOtp as jest.Mock).mockResolvedValue({ success: true });

    const req = new NextRequest("http://localhost:3000/api/auth/verify-otp", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        mobile: "09123456789",
        code: "123456",
        preVerify: true,
      }),
    });

    const res = await verifyOtpPost(req);
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(data).toEqual({ success: true });
    expect(AuthService.verifyOtp).toHaveBeenCalledWith(
      "09123456789",
      123456,
      true
    );
  });
});

describe("POST /api/auth/logout", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("calls signOut, clears NextAuth v4/v5 session cookies, and returns { success: true }", async () => {
    (signOut as jest.Mock).mockResolvedValue(undefined);

    const res = await logoutPost();
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(data.success).toBe(true);
    expect(signOut).toHaveBeenCalledWith({ redirect: false });
    expect(mockCookieDelete).toHaveBeenCalledWith("next-auth.session-token");
    expect(mockCookieDelete).toHaveBeenCalledWith("authjs.session-token");
    expect(mockCookieDelete).toHaveBeenCalledWith(
      "__Secure-authjs.session-token"
    );
  });
});

describe("proxy middleware", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("returns 200 pong on /ping", async () => {
    const req = new NextRequest("http://localhost:3000/ping");
    const res = await proxy(req);
    expect(res.status).toBe(200);
    expect(await res.text()).toBe("pong");
  });

  it("returns 401 for unauthenticated /api/admin/users", async () => {
    (getToken as jest.Mock).mockResolvedValue(null);
    const req = new NextRequest("http://localhost:3000/api/admin/users");
    const res = await proxy(req);
    expect(res.status).toBe(401);
  });

  it("redirects unauthenticated /dashboard requests to /login?redirectUrl=...", async () => {
    (getToken as jest.Mock).mockResolvedValue(null);
    const req = new NextRequest("http://localhost:3000/dashboard");
    const res = await proxy(req);
    expect(res.status).toBe(307);
    const location = res.headers.get("location") || "";
    expect(location).toContain("/login?redirectUrl=");
    expect(location).toContain(encodeURIComponent("http://localhost:3000/dashboard"));
  });

  it("redirects logged-in user visiting /login back to /", async () => {
    (getToken as jest.Mock).mockResolvedValue({
      id: "user-1",
      role: "USER",
      mobile: "09123456789",
    });
    const req = new NextRequest("http://localhost:3000/login");
    const res = await proxy(req);
    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toBe("http://localhost:3000/");
  });
});
