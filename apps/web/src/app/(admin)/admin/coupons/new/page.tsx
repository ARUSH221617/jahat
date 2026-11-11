"use client";

import { useRouter } from "next/navigation";
import { DynamicForm } from "@/components/admin/dynamic-form";
import { couponFields, couponIcon } from "../fields";

export default function NewCouponPage() {
  const router = useRouter();

  // Transform data: ensure uppercase code, null empty values
  const transformData = (data: any) => {
    return {
      ...data,
      code: data.code ? data.code.trim().toUpperCase() : "",
      maxUses: data.maxUses ? Number(data.maxUses) : null,
      expiresAt: data.expiresAt ? data.expiresAt : null,
    };
  };

  return (
    <div className="p-4 md:p-6">
      <DynamicForm
        title="کد تخفیف"
        icon={couponIcon}
        fields={couponFields}
        initialData={null}
        apiEndpoint="/api/admin/coupons"
        onSuccess={() => router.push("/admin/coupons")}
        onCancel={() => router.push("/admin/coupons")}
        transformData={transformData}
      />
    </div>
  );
}
