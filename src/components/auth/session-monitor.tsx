"use client";

import { useSession, signOut } from "next-auth/react";
import { usePathname } from "next/navigation";
import { useEffect } from "react";

const protectedPrefixes = ["/dashboard", "/admin", "/chat", "/cart/checkout"];

export function SessionMonitor() {
  const { status } = useSession();
  const pathname = usePathname();

  useEffect(() => {
    if (status === "unauthenticated") {
      const isProtected = protectedPrefixes.some((prefix) =>
        pathname?.startsWith(prefix)
      );

      if (isProtected) {
        signOut({ callbackUrl: `/login?redirectUrl=${encodeURIComponent(pathname)}&message=session_expired` });
      }
    }
  }, [status, pathname]);

  return null;
}
