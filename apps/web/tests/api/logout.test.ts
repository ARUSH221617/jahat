/**
 * @jest-environment node
 */

import { POST as logout } from "@/app/api/auth/logout/route";
import { cookies } from "next/headers";
import { signOut } from "@/lib/auth";

jest.mock("next/headers", () => ({
  cookies: jest.fn(),
}));

jest.mock("@/lib/auth", () => ({
  signOut: jest.fn().mockResolvedValue(undefined),
}));

describe("Authentication Logout & Root Navigation [US7]", () => {
  it("cleans session and auth cookies upon POST /api/auth/logout", async () => {
    const deletedCookies: string[] = [];
    (cookies as jest.Mock).mockResolvedValue({
      delete: jest.fn((name: string) => {
        deletedCookies.push(name);
      }),
    });

    const res = await logout();
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.success).toBe(true);
    expect(signOut).toHaveBeenCalledWith({ redirect: false });

    expect(deletedCookies).toContain("next-auth.session-token");
    expect(deletedCookies).toContain("__Secure-next-auth.session-token");
  });
});
