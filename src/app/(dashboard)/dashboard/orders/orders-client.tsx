"use client";

import { useState } from "react";
import { CreditCard, CheckCircle, Clock, AlertCircle, Copy } from "lucide-react";
import { toast } from "sonner";

interface Order {
  id: string;
  date: string;
  amount: string;
  status: string;
  statusKey: string;
  gateway: string;
  items: string;
  trackingCode: string;
}

export default function OrdersClient({ purchases }: { purchases: Order[] }) {
  const [copiedTrackingCode, setCopiedTrackingCode] = useState<string | null>(null);

  const handleCopyTrackingCode = async (code: string) => {
    if (!code || code === "-") return;

    try {
      await navigator.clipboard.writeText(code);
      setCopiedTrackingCode(code);
      setTimeout(() => setCopiedTrackingCode(null), 2000);
      toast.success("کد پیگیری کپی شد");
    } catch {
      toast.error("کپی کد پیگیری انجام نشد");
    }
  };

  const getStatusBadgeClasses = (statusKey: string) => {
    switch (statusKey) {
      case "SUCCESS":
        return "bg-emerald-50 text-emerald-600 border-emerald-100";
      case "PENDING":
        return "bg-amber-50 text-amber-600 border-amber-100";
      case "FAILED":
        return "bg-rose-50 text-rose-600 border-rose-100";
      default:
        return "bg-slate-50 text-slate-600 border-slate-100";
    }
  };

  const getStatusIcon = (statusKey: string) => {
    switch (statusKey) {
      case "SUCCESS":
        return <CheckCircle className="w-3 h-3" />;
      case "PENDING":
        return <Clock className="w-3 h-3" />;
      case "FAILED":
        return <AlertCircle className="w-3 h-3" />;
      default:
        return <CheckCircle className="w-3 h-3" />;
    }
  };

  return (
    <div className="bg-white rounded-3xl border border-slate-100 p-6 shadow-sm space-y-6">
      <div className="pb-3 border-b border-slate-100">
        <h3 className="font-extrabold text-[#004e75] text-base sm:text-lg">تاریخچه سفارشات و تراکنش‌ها</h3>
      </div>

      {purchases.length > 0 ? (
        <div className="overflow-x-auto">
          <table className="w-full text-right border-collapse text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-slate-100 text-slate-400 font-bold">
                <th className="py-3 px-4">توضیحات سفارش</th>
                <th className="py-3 px-4">تاریخ تراکنش</th>
                <th className="py-3 px-4">مبلغ پرداختی</th>
                <th className="py-3 px-4">درگاه بانکی</th>
                <th className="py-3 px-4">کد پیگیری</th>
                <th className="py-3 px-4">وضعیت</th>
              </tr>
            </thead>
            <tbody className="font-medium text-slate-700">
              {purchases.map((order) => (
                <tr key={order.id} className="border-b border-slate-50 hover:bg-slate-50/50 transition-colors">
                  <td className="py-4 px-4 font-bold text-[#004e75]">{order.items}</td>
                  <td className="py-4 px-4 text-slate-400 font-bold">{order.date}</td>
                  <td className="py-4 px-4 font-extrabold">{order.amount}</td>
                  <td className="py-4 px-4 text-slate-400 font-bold">{order.gateway}</td>
                  <td className="py-4 px-4">
                    {order.trackingCode && order.trackingCode !== "-" ? (
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-[11px] text-slate-700">
                          {order.trackingCode}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleCopyTrackingCode(order.trackingCode)}
                          className="rounded-full border border-slate-200 p-1.5 text-slate-500 transition hover:border-[#219ebc] hover:text-[#219ebc]"
                          aria-label="Copy tracking code"
                        >
                          {copiedTrackingCode === order.trackingCode ? (
                            <CheckCircle className="h-3.5 w-3.5" />
                          ) : (
                            <Copy className="h-3.5 w-3.5" />
                          )}
                        </button>
                      </div>
                    ) : (
                      <span className="text-slate-400">-</span>
                    )}
                  </td>
                  <td className="py-4 px-4">
                    <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold border ${getStatusBadgeClasses(order.statusKey || "PENDING")}`}>
                      {getStatusIcon(order.statusKey || "PENDING")}
                      {order.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="text-center py-12 space-y-4">
          <CreditCard className="h-16 w-16 text-slate-200 mx-auto" />
          <h4 className="font-extrabold text-[#004e75] text-base">هیچ تراکنشی یافت نشد</h4>
          <p className="text-xs text-slate-400 font-medium max-w-xs mx-auto leading-relaxed">
            شما هنوز هیچ محصول یا دوره‌ای خریداری نکرده‌اید.
          </p>
        </div>
      )}
    </div>
  );
}
