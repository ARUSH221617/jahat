/**
 * @jest-environment node
 */

import { sanitizeRedirectUrl } from "@/lib/auth/redirect";
import { POST as sendOtp } from "@/app/api/auth/send-otp/route";
import { PUT as updateProfile } from "@/app/api/user/profile/route";
import { db } from "@/lib/db";
import { auth } from "@/lib/auth";
import { redis } from "@/lib/redis";
import { AuthService } from "@/services/AuthService";

jest.mock("@/lib/auth", () => ({
  auth: jest.fn(),
}));

jest.mock("@/services/AuthService", () => ({
  AuthService: {
    sendOtp: jest.fn().mockResolvedValue({ success: true, message: "Code sent" }),
    verifyOtp: jest.fn(),
  },
}));

jest.mock("@/lib/redis", () => ({
  redis: {
    incr: jest.fn(),
    expire: jest.fn(),
  },
}));

jest.mock("@/lib/db", () => ({
  db: {
    user: {
      findUnique: jest.fn(),
      update: jest.fn(),
    },
  },
}));

describe("Authentication & Profile Hardening [US3]", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe("Redirect URL Sanitization", () => {
    it("allows valid relative internal paths", () => {
      expect(sanitizeRedirectUrl("/dashboard")).toBe("/dashboard");
      expect(sanitizeRedirectUrl("/cart")).toBe("/cart");
      expect(sanitizeRedirectUrl("/courses/math-9")).toBe("/courses/math-9");
      expect(sanitizeRedirectUrl("/settings?tab=profile")).toBe("/settings?tab=profile");
    });

    it("rejects open redirect attempts to external protocols and domains", () => {
      expect(sanitizeRedirectUrl("https://evil.com")).toBe("/dashboard");
      expect(sanitizeRedirectUrl("http://attacker.org")).toBe("/dashboard");
      expect(sanitizeRedirectUrl("//malicious.com/phish")).toBe("/dashboard");
      expect(sanitizeRedirectUrl("/\\evil.com")).toBe("/dashboard");
      expect(sanitizeRedirectUrl("javascript:alert(1)")).toBe("/dashboard");
      expect(sanitizeRedirectUrl(null)).toBe("/dashboard");
      expect(sanitizeRedirectUrl("")).toBe("/dashboard");
    });
  });

  describe("OTP Rate Limiting (POST /api/auth/send-otp)", () => {
    it("allows requests when under the rate limit threshold", async () => {
      (redis.incr as jest.Mock).mockResolvedValue(1); // 1st request

      const req = new Request("http://localhost/api/auth/send-otp", {
        method: "POST",
        headers: { "content-type": "application/json", "x-forwarded-for": "10.0.0.1" },
        body: JSON.stringify({ mobile: "09121112233" }),
      });

      const res = await sendOtp(req as any);
      expect(res.status).toBe(200);
      expect(AuthService.sendOtp).toHaveBeenCalled();
    });

    it("triggers 429 Too Many Requests when rate limit exceeded (>3 requests)", async () => {
      (redis.incr as jest.Mock).mockResolvedValue(4); // 4th request in window

      const req = new Request("http://localhost/api/auth/send-otp", {
        method: "POST",
        headers: { "content-type": "application/json", "x-forwarded-for": "10.0.0.1" },
        body: JSON.stringify({ mobile: "09121112233" }),
      });

      const res = await sendOtp(req as any);
      expect(res.status).toBe(429);
      const data = await res.json();
      expect(data.error).toContain("بیش از حد مجاز");
    });
  });

  describe("Profile Mobile Verification (PUT /api/user/profile)", () => {
    it("updates name without requiring OTP if mobile is unchanged", async () => {
      (auth as jest.Mock).mockResolvedValue({ user: { id: "user_p1" } });
      (db.user.findUnique as jest.Mock).mockResolvedValue({
        id: "user_p1",
        mobile: "09123334455",
      });
      (db.user.update as jest.Mock).mockResolvedValue({
        id: "user_p1",
        name: "علی جدید",
        mobile: "09123334455",
      });

      const req = new Request("http://localhost/api/user/profile", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ name: "علی جدید", mobile: "09123334455" }),
      });

      const res = await updateProfile(req);
      expect(res.status).toBe(200);
      const data = await res.json();
      expect(data.success).toBe(true);
    });

    it("requires OTP verification when changing mobile phone number", async () => {
      (auth as jest.Mock).mockResolvedValue({ user: { id: "user_p1" } });
      (db.user.findUnique as jest.Mock).mockImplementation(async ({ where }: any) => {
        if (where.id === "user_p1") {
          return { id: "user_p1", mobile: "09123334455" };
        }
        return null; // new mobile not taken
      });

      // Requesting mobile change without otpCode
      const req = new Request("http://localhost/api/user/profile", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ name: "علی", mobile: "09998887766" }),
      });

      const res = await updateProfile(req);
      expect(res.status).toBe(400);
      const data = await res.json();
      expect(data.requireOtp).toBe(true);
    });
  });
});
