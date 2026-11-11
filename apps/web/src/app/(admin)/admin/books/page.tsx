"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

export default function BooksRedirectPage() {
  const router = useRouter();

  useEffect(() => {
    router.replace("/admin/products?tab=catalog&type=BOOK");
  }, [router]);

  return null;
}
