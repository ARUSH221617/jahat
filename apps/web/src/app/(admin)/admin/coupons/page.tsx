"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

export default function CouponsRedirectPage() {
  const router = useRouter();

  useEffect(() => {
    router.replace("/admin/products?tab=coupons");
  }, [router]);

  return null;
}
