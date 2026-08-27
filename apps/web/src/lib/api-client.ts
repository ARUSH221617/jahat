import { signOut } from "next-auth/react";

/**
 * Client-side fetch wrapper that automatically triggers signout/login redirect on 401 Unauthorized.
 */
export async function apiFetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  const response = await fetch(input, init);

  if (response.status === 401) {
    if (typeof window !== "undefined") {
      await signOut({ callbackUrl: "/login?message=session_expired" });
    }
  }

  return response;
}
