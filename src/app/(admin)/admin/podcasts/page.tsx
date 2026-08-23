"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

export default function PodcastsRedirectPage() {
  const router = useRouter();

  useEffect(() => {
    router.replace("/admin/products?tab=catalog&type=PODCAST");
  }, [router]);

  return null;
}
