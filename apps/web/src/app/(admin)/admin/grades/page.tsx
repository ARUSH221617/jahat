"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

export default function GradesRedirectPage() {
  const router = useRouter();

  useEffect(() => {
    router.replace("/admin/products?tab=grades");
  }, [router]);

  return null;
}
