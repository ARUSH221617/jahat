"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { Button } from "@/components/ui/admin/button";
import { Input } from "@/components/ui/admin/input";
import { Textarea } from "@/components/ui/admin/textarea";
import { Label } from "@/components/ui/admin/label";
import { toast } from "sonner";
import { Order } from "./columns";

const transactionSchema = z.object({
  status: z.enum(["PENDING", "SUCCESS", "FAILED"]),
  firstName: z.string().min(1, "First Name is required"),
  lastName: z.string().min(1, "Last Name is required"),
  phone: z.string().min(10, "Phone number must be at least 10 digits"),
  email: z.string().email("Invalid email format").nullable().or(z.literal("")),
  address: z.string().nullable().optional(),
});

type TransactionFormValues = z.infer<typeof transactionSchema>;

interface TransactionFormProps {
  initialData: Order | null;
  onSuccess: () => void;
  onCancel: () => void;
}

export function TransactionForm({
  initialData,
  onSuccess,
  onCancel,
}: TransactionFormProps) {
  const [isLoading, setIsLoading] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<TransactionFormValues>({
    resolver: zodResolver(transactionSchema as any),
    defaultValues: {
      status: initialData?.status || "PENDING",
      firstName: initialData?.firstName || "",
      lastName: initialData?.lastName || "",
      phone: initialData?.phone || "",
      email: initialData?.email || "",
      address: initialData?.address || "",
    },
  });

  const onSubmit = async (data: TransactionFormValues) => {
    if (!initialData) return;
    setIsLoading(true);

    try {
      const response = await fetch(
        `/api/admin/transactions/${initialData.id}`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            ...data,
            email: data.email || null,
            address: data.address || null,
          }),
        },
      );

      if (response.ok) {
        toast.success("تراکنش با موفقیت بروزرسانی شد");
        onSuccess();
      } else {
        const errorData = await response.json();
        toast.error(errorData.error || "خطا در بروزرسانی اطلاعات تراکنش");
      }
    } catch (error) {
      console.error("Error updating transaction:", error);
      toast.error("خطایی در ذخیره تغییرات رخ داد");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-6 text-right" dir="rtl">
      <div className="space-y-4">
        {/* Order Status */}
        <div className="space-y-2">
          <Label htmlFor="status">وضعیت سفارش</Label>
          <select
            id="status"
            {...register("status")}
            className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <option value="PENDING">در انتظار پرداخت (Pending)</option>
            <option value="SUCCESS">موفق / تکمیل شده (Success)</option>
            <option value="FAILED">ناموفق / لغو شده (Failed)</option>
          </select>
          {errors.status && (
            <p className="text-sm text-red-500">{errors.status.message}</p>
          )}
        </div>

        {/* Customer Names */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label htmlFor="firstName">نام</Label>
            <Input id="firstName" {...register("firstName")} />
            {errors.firstName && (
              <p className="text-sm text-red-500">{errors.firstName.message}</p>
            )}
          </div>
          <div className="space-y-2">
            <Label htmlFor="lastName">نام خانوادگی</Label>
            <Input id="lastName" {...register("lastName")} />
            {errors.lastName && (
              <p className="text-sm text-red-500">{errors.lastName.message}</p>
            )}
          </div>
        </div>

        {/* Contact info */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label htmlFor="phone">شماره تماس</Label>
            <Input id="phone" {...register("phone")} dir="ltr" className="text-left font-mono" />
            {errors.phone && (
              <p className="text-sm text-red-500">{errors.phone.message}</p>
            )}
          </div>
          <div className="space-y-2">
            <Label htmlFor="email">ایمیل</Label>
            <Input id="email" type="email" {...register("email")} dir="ltr" className="text-left font-mono" />
            {errors.email && (
              <p className="text-sm text-red-500">{errors.email.message}</p>
            )}
          </div>
        </div>

        {/* Shipping Address */}
        <div className="space-y-2">
          <Label htmlFor="address">آدرس پستی و توضیحات ارسال</Label>
          <Textarea
            id="address"
            rows={3}
            {...register("address")}
            placeholder="آدرس پستی دقیق جهت ارسال محصولات فیزیکی..."
          />
          {errors.address && (
            <p className="text-sm text-red-500">{errors.address.message}</p>
          )}
        </div>
      </div>

      <div className="flex justify-end gap-3 pt-4 border-t">
        <Button
          type="button"
          variant="outline"
          onClick={onCancel}
          disabled={isLoading}
        >
          انصراف
        </Button>
        <Button type="submit" disabled={isLoading}>
          {isLoading ? "در حال ذخیره‌سازی..." : "ذخیره تغییرات"}
        </Button>
      </div>
    </form>
  );
}
