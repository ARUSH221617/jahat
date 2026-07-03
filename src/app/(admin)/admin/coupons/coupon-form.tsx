"use client";

import { useEffect, useState } from "react";
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Coupon } from "./columns";
import { toast } from "sonner";

const couponSchema = z.object({
  code: z.string().min(1, "Coupon code is required").transform(val => val.trim().toUpperCase()),
  discountPercent: z.coerce.number().min(0, "Discount cannot be negative").max(100, "Discount cannot exceed 100"),
  active: z.boolean().default(true),
  maxUses: z.coerce.number().nullable().optional(),
  expiresAt: z.string().nullable().optional(),
});

type CouponFormValues = z.infer<typeof couponSchema>;

interface CouponFormProps {
  initialData: Coupon | null;
  onSuccess: () => void;
  onCancel: () => void;
}

export function CouponForm({ initialData, onSuccess, onCancel }: CouponFormProps) {
  const [loading, setLoading] = useState(false);

  const form = useForm<CouponFormValues>({
    resolver: zodResolver(couponSchema),
    defaultValues: {
      code: "",
      discountPercent: 0,
      active: true,
      maxUses: null,
      expiresAt: "",
    },
  });

  useEffect(() => {
    if (initialData) {
      // Format expiresAt for input type="date"
      let formattedDate = "";
      if (initialData.expiresAt) {
        const d = new Date(initialData.expiresAt);
        formattedDate = d.toISOString().split("T")[0];
      }

      form.reset({
        code: initialData.code,
        discountPercent: initialData.discountPercent,
        active: initialData.active,
        maxUses: initialData.maxUses,
        expiresAt: formattedDate,
      });
    }
  }, [initialData, form]);

  const onSubmit = async (data: CouponFormValues) => {
    setLoading(true);
    try {
      const url = initialData
        ? `/api/admin/coupons/${initialData.id}`
        : `/api/admin/coupons`;

      const method = initialData ? "PUT" : "POST";

      // Transform empty values or 0 values for maxUses into null
      const payload = {
        ...data,
        maxUses: data.maxUses ? Number(data.maxUses) : null,
        expiresAt: data.expiresAt ? data.expiresAt : null,
      };

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const result = await res.json();
        throw new Error(result.error || "Something went wrong");
      }

      onSuccess();
    } catch (error: any) {
      toast.error(error.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label htmlFor="code">Coupon Code</Label>
            <Input
              id="code"
              placeholder="e.g. JAHAT10"
              {...form.register("code")}
            />
            {form.formState.errors.code && (
              <p className="text-sm text-red-500">{form.formState.errors.code.message}</p>
            )}
          </div>
          <div className="space-y-2">
            <Label htmlFor="discountPercent">Discount Percentage</Label>
            <Input
              id="discountPercent"
              type="number"
              min="0"
              max="100"
              placeholder="e.g. 15"
              {...form.register("discountPercent")}
            />
            {form.formState.errors.discountPercent && (
              <p className="text-sm text-red-500">{form.formState.errors.discountPercent.message}</p>
            )}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label htmlFor="maxUses">Max Uses (Optional)</Label>
            <Input
              id="maxUses"
              type="number"
              placeholder="No limit"
              {...form.register("maxUses")}
            />
            {form.formState.errors.maxUses && (
              <p className="text-sm text-red-500">{form.formState.errors.maxUses.message}</p>
            )}
          </div>
          <div className="space-y-2">
            <Label htmlFor="expiresAt">Expiration Date (Optional)</Label>
            <Input
              id="expiresAt"
              type="date"
              {...form.register("expiresAt")}
            />
            {form.formState.errors.expiresAt && (
              <p className="text-sm text-red-500">{form.formState.errors.expiresAt.message}</p>
            )}
          </div>
        </div>

        <div className="flex items-center space-x-3 gap-2 border-t pt-4">
          <Controller
            control={form.control}
            name="active"
            render={({ field }) => (
              <Switch
                checked={field.value}
                onCheckedChange={field.onChange}
                id="active"
              />
            )}
          />
          <Label htmlFor="active">Active Status</Label>
        </div>
      </div>

      <div className="flex justify-end gap-2 border-t pt-4">
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" disabled={loading} className="bg-[#004e75] hover:bg-[#219ebc]">
          {loading ? "Saving..." : initialData ? "Update Coupon" : "Create Coupon"}
        </Button>
      </div>
    </form>
  );
}
