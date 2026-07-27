"use client";

import { use } from "react";
import { useRouter } from "next/navigation";
import { ProductForm } from "../../product-form";

interface EditProductPageProps {
  params: Promise<{ id: string }>;
}

export default function EditProductPage({ params }: EditProductPageProps) {
  const router = useRouter();
  const { id } = use(params);

  // ProductForm internally fetches details when initialData.id is provided,
  // so we can just pass { id } as the initialData object.
  const productData = { id } as any;

  return (
    <div className="p-4 md:p-6">
      <ProductForm
        initialData={productData}
        onSuccess={() => router.push("/admin/products")}
        onCancel={() => router.push("/admin/products")}
      />
    </div>
  );
}
