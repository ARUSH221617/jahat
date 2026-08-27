"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

export default function BlogActionsRedirectPage() {
  const router = useRouter();

  useEffect(() => {
    router.replace("/admin/blog?tab=actions");
  }, [router]);

  return null;
}
