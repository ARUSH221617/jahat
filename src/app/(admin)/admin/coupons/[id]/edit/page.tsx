"use client";

import { useEffect, useState, use } from "react";
import { useRouter } from "next/navigation";
import { DynamicForm } from "@/components/admin/dynamic-form";
import { couponFields, couponIcon } from "../../fields";
import { toast } from "sonner";

interface EditCouponPageProps {
  params: Promise<{ id: string }>;
}

export default function EditCouponPage({ params }: EditCouponPageProps) {
  const router = useRouter();
  const { id } = use(params);
  const [coupon, setCoupon] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchCoupon = async () => {
      try {
        const response = await fetch(`/api/admin/coupons/${id}`);
        if (!response.ok) {
          throw new Error("Failed to fetch coupon details");
        }
        const data = await response.json();
        setCoupon(data);
      } catch (error) {
        console.error("Error fetching coupon:", error);
        toast.error("خطا در دریافت اطلاعات کد تخفیف");
        router.push("/admin/coupons");
      } finally {
        setLoading(false);
      }
    };

    fetchCoupon();
  }, [id, router]);

  // Transform data: ensure uppercase code, null empty values
  const transformData = (data: any) => {
    return {
      ...data,
      code: data.code ? data.code.trim().toUpperCase() : "",
      maxUses: data.maxUses ? Number(data.maxUses) : null,
      expiresAt: data.expiresAt ? data.expiresAt : null,
    };
  };

  if (loading) {
    return (
      <div className="p-4 md:p-6 text-center text-muted-foreground text-xs">
        در حال بارگذاری اطلاعات کد تخفیف...
      </div>
    );
  }

  return (
    <div className="p-4 md:p-6">
      <DynamicForm
        title="کد تخفیف"
        icon={couponIcon}
        fields={couponFields}
        initialData={coupon}
        apiEndpoint="/api/admin/coupons"
        appendIdToUrl={true}
        onSuccess={() => router.push("/admin/coupons")}
        onCancel={() => router.push("/admin/coupons")}
        transformData={transformData}
      />
    </div>
  );
}
