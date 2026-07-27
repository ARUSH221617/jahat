"use client";

import { useRouter } from "next/navigation";
import { DynamicForm } from "@/components/admin/dynamic-form";
import { productFields, productIcon } from "../fields";

export default function NewProductPage() {
  const router = useRouter();

  return (
    <div className="p-4 md:p-6">
      <DynamicForm
        title="Product"
        icon={productIcon}
        fields={productFields}
        initialData={null}
        apiEndpoint="/api/admin/products"
        onSuccess={() => router.push("/admin/products")}
        onCancel={() => router.push("/admin/products")}
      />
    </div>
  );
}
