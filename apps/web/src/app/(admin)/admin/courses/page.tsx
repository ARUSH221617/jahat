"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

export default function CoursesRedirectPage() {
  const router = useRouter();

  useEffect(() => {
    router.replace("/admin/products?tab=catalog&type=COURSE");
  }, [router]);

  return null;
}
