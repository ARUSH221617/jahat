import { entitledOrder } from "@/lib/enrollment";
import { auth } from '@/lib/auth';
import { db } from '@/lib/db';
import React from "react";
import Link from "next/link";
import { CheckCircle2, XCircle, ArrowLeft, RefreshCw } from "lucide-react";

interface PaymentVerifyPageProps {
  searchParams: Promise<{
    Authority?: string;
    Status?: string;
    orderId?: string;
  }>;
}

export default async function PaymentVerifyPage({ searchParams }: PaymentVerifyPageProps) {
  const { Authority, orderId } = await searchParams;
  const userId = (await auth())?.user?.id;
  const paid = userId && (orderId || Authority) ? await db.order.findFirst({
    where: { userId, id: orderId, authority: Authority, ...entitledOrder },
    select: { paymentRefId: true, trackingCode: true }
  }) : null;
  const isSuccess = Boolean(paid);
  return (
    <div className="min-h-[70vh] flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-md rounded-2xl bg-card border border-border p-6 md:p-8 text-center shadow-sm space-y-6">
        {isSuccess ? (
          <>
            <div className="mx-auto w-16 h-16 rounded-full bg-emerald-500/10 text-emerald-500 flex items-center justify-center">
              <CheckCircle2 className="w-10 h-10" />
            </div>

            <div className="space-y-2">
              <h1 className="text-xl font-bold text-foreground">پرداخت با موفقیت انجام شد</h1>
              <p className="text-xs text-muted-foreground leading-relaxed">
                ثبت‌نام شما در دوره با موفقیت نهایی شد. دسترسی شما به محتوای آموزشی و سرفصل‌ها فعال است.
              </p>
            </div>

            <div className="rounded-xl bg-muted/50 p-4 border border-border/60 text-xs space-y-2">
              <div className="flex justify-between items-center text-muted-foreground">
                <span>کد رهگیری بانکی:</span>
                <span className="font-mono font-bold text-foreground">
                  {paid?.paymentRefId || paid?.trackingCode}
                </span>
              </div>
              {orderId && (
                <div className="flex justify-between items-center text-muted-foreground">
                  <span>شناسه سفارش:</span>
                  <span className="font-mono text-foreground">{orderId}</span>
                </div>
              )}
            </div>

            <div className="pt-2">
              <Link
                href="/learn"
                className="w-full py-3 px-6 rounded-xl bg-primary text-primary-foreground text-xs font-bold shadow-sm hover:opacity-95 transition flex items-center justify-center gap-2"
              >
                <span>ورود به میز یادگیری</span>
                <ArrowLeft className="w-4 h-4 rtl:rotate-180" />
              </Link>
            </div>
          </>
        ) : (
          <>
            <div className="mx-auto w-16 h-16 rounded-full bg-destructive/10 text-destructive flex items-center justify-center">
              <XCircle className="w-10 h-10" />
            </div>

            <div className="space-y-2">
              <h1 className="text-xl font-bold text-foreground">پرداخت تأیید نشده است</h1>
              <p className="text-xs text-muted-foreground leading-relaxed">
                پیش از پرداخت دوباره، وضعیت سفارش را در حساب خود بررسی کن.
              </p>
            </div>

            <div className="pt-2 flex flex-col gap-2">
              <Link
                href="/cart"
                className="w-full py-3 px-6 rounded-xl bg-primary text-primary-foreground text-xs font-bold shadow-sm hover:opacity-95 transition flex items-center justify-center gap-2"
              >
                <RefreshCw className="w-4 h-4" />
                <span>تلاش مجدد برای پرداخت</span>
              </Link>
              <Link
                href="/dashboard/orders"
                className="w-full py-2.5 px-6 rounded-xl text-xs font-medium text-muted-foreground hover:text-foreground transition"
              >
                پیگیری سفارش
              </Link>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
