import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { signOut } from "@/lib/auth";

export async function POST() {
  try {
    await signOut({ redirect: false });
  } catch {
    // Proceed with explicit cookie cleanup even if NextAuth signOut throws in edge/test contexts
  }

  const cookieStore = await cookies();
  const sessionCookieNames = [
    // NextAuth v4
    "next-auth.session-token",
    "__Secure-next-auth.session-token",
    "next-auth.csrf-token",
    "__Host-next-auth.csrf-token",
    "next-auth.callback-url",
    "__Secure-next-auth.callback-url",
    // Auth.js / NextAuth v5
    "authjs.session-token",
    "__Secure-authjs.session-token",
    "authjs.csrf-token",
    "__Host-authjs.csrf-token",
    "authjs.callback-url",
    "__Secure-authjs.callback-url",
    // Chunked cookies
    "authjs.session-token.0",
    "authjs.session-token.1",
    "__Secure-authjs.session-token.0",
    "__Secure-authjs.session-token.1",
  ];

  for (const name of sessionCookieNames) {
    cookieStore.delete(name);
  }

  return NextResponse.json({ success: true, message: "Logged out successfully" });
}
