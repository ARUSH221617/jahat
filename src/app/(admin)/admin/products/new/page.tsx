"use client";

import { useRouter } from "next/navigation";
import { ProductForm } from "../product-form";

export default function NewProductPage() {
  const router = useRouter();

  return (
    <div className="p-4 md:p-6">
      <ProductForm
        initialData={null}
        onSuccess={() => router.push("/admin/products")}
        onCancel={() => router.push("/admin/products")}
      />
    </div>
  );
}
