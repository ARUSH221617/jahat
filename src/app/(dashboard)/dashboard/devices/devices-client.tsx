"use client";

import { useEffect, useState, useCallback } from "react";
import { MonitorSmartphone, RefreshCw, Trash2, ShieldAlert, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";

interface DeviceRow {
  id: string;
  name: string | null;
  fingerprint: string;
  lastSeenAt: string;
  createdAt: string;
  online: boolean;
  sessionCount: number;
  limit: number;
}

interface ResponseShape {
  devices: DeviceRow[];
  limits?: { maxDevices?: number; maxSessionsPerDevice?: number };
}

export function DevicesClient({ userId }: { userId: string }) {
  void userId;
  const [devices, setDevices] = useState<DeviceRow[]>([]);
  const [limits, setLimits] = useState<{ maxDevices?: number; maxSessionsPerDevice?: number }>({});
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [revoking, setRevoking] = useState<string | null>(null);

  /**
   * Ensure the current browser is registered as a device (same fingerprint as
   * the secure player) so a logged-in user sees their own device right away.
   *
   * We persist a session token so repeat visits renew it instead of consuming
   * a fresh slot each time (per-device session cap is 2). A 403 from the Deny
   * policy is tolerated: it just means the caps are full; we still show the
   * existing list.
   */
  const ensureDevice = useCallback(async () => {
    let fingerprint = localStorage.getItem("jahat-device-id");
    if (!fingerprint) {
      fingerprint =
        "dev_" + Math.random().toString(36).slice(2) + Date.now().toString(36);
      localStorage.setItem("jahat-device-id", fingerprint);
    }
    const savedToken = localStorage.getItem("jahat-device-session") || undefined;
    try {
      const res = await fetch("/api/v1/devices", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fingerprint,
          name: `${navigator.platform || "browser"} (${navigator.userAgent?.slice(0, 30) || "unknown"})`,
          sessionToken: savedToken,
        }),
      });
      // Remember a fresh token so future visits renew rather than stack.
      if (res.ok) {
        try {
          const data = await res.json();
          if (data.session?.sessionToken) {
            localStorage.setItem("jahat-device-session", data.session.sessionToken);
          }
        } catch {
          /* body may be { renewed, ... } without a new token */
        }
      }
      return res.status; // 201 created, 200 renewed, 403 denied
    } catch {
      return -1;
    }
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    await ensureDevice();
    try {
      const res = await fetch("/api/v1/devices", { cache: "no-store" });
      if (!res.ok) throw new Error("خطا در دریافت لیست دستگاه‌ها");
      const data: ResponseShape = await res.json();
      setDevices(data.devices || []);
      setLimits(data.limits || {});
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا");
    } finally {
      setLoading(false);
    }
  }, [ensureDevice]);

  useEffect(() => {
    load();
  }, [load]);

  const revoke = async (deviceId: string) => {
    setRevoking(deviceId);
    setError(null);
    try {
      const res = await fetch(`/api/v1/devices?deviceId=${deviceId}`, {
        method: "DELETE",
        cache: "no-store",
      });
      if (!res.ok) throw new Error("خطا در حذف دستگاه");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا");
    } finally {
      setRevoking(null);
    }
  };

  const fmtDate = (iso: string) => {
    try {
      return new Date(iso).toLocaleDateString("fa-IR");
    } catch {
      return "";
    }
  };

  return (
    <div dir="rtl" className="bg-white rounded-3xl border border-slate-100 p-6 shadow-sm space-y-6">
      <title>مدیریت دستگاه‌ها | جهت</title>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-slate-100 gap-3">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-cyan-50 flex items-center justify-center">
            <MonitorSmartphone className="h-5 w-5 text-[#219ebc]" />
          </div>
          <div>
            <h3 className="font-extrabold text-[#004e75] text-base sm:text-lg">مدیریت دستگاه‌ها و نشست‌ها</h3>
            <p className="text-xs text-slate-400 font-medium mt-0.5">
              طبق سیاست امنیتی حداکثر{" "}
              <span className="font-bold text-slate-500">{limits.maxDevices ?? 3} دستگاه</span> و{" "}
              <span className="font-bold text-slate-500">{limits.maxSessionsPerDevice ?? 2} نشست همزمان</span>{" "}
              مجاز است.
            </p>
          </div>
        </div>
        <Button variant="outline" onClick={load} disabled={loading} className="h-10 text-xs font-bold rounded-xl">
          {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
          به‌روزرسانی
        </Button>
      </div>

      {error && (
        <div className="flex items-center gap-2 text-xs text-red-600 bg-red-50 border border-red-100 rounded-xl px-4 py-3 font-medium">
          <ShieldAlert className="w-4 h-4" /> {error}
        </div>
      )}

      {loading && devices.length === 0 ? (
        <div className="text-center py-12 text-slate-400">
          <Loader2 className="w-8 h-8 animate-spin mx-auto mb-2" />
          <p className="text-xs font-semibold">در حال بارگذاری...</p>
        </div>
      ) : devices.length === 0 ? (
        <div className="text-center py-12 space-y-2">
          <MonitorSmartphone className="h-12 w-12 text-slate-200 mx-auto" />
          <p className="text-xs text-slate-400 font-semibold">هنوز دستگاهی ثبت نشده است.</p>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="flex items-center justify-between text-[11px] text-slate-400 font-bold px-1">
            <span>{devices.length.toLocaleString("fa-IR")} دستگاه فعال</span>
            <span>حداکثر مجاز: {limits.maxDevices ?? 3}</span>
          </div>
          {devices.map((d) => (
            <div key={d.id} className="rounded-2xl border border-slate-100 bg-slate-50/50 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-white border border-slate-100 flex items-center justify-center">
                  <MonitorSmartphone className={`h-5 w-5 ${d.online ? "text-emerald-600" : "text-slate-300"}`} />
                </div>
                <div>
                  <p className="font-extrabold text-xs text-[#004e75]">{d.name || "دستگاه نامشخص"}</p>
                  <p className="text-[10px] text-slate-400 font-medium mt-0.5">
                    {d.sessionCount.toLocaleString("fa-IR")} / {d.limit} نشست · آخرین بازدید {fmtDate(d.lastSeenAt)}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <span
                  className={`text-[10px] font-bold px-2.5 py-1 rounded-full ${
                    d.online ? "bg-emerald-50 text-emerald-600" : "bg-slate-100 text-slate-400"
                  }`}
                >
                  {d.online ? "آنلاین" : "آفلاین"}
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={revoking === d.id}
                  onClick={() => revoke(d.id)}
                  className="h-9 text-xs font-bold rounded-xl text-red-500 border-red-200 hover:bg-red-50"
                >
                  {revoking === d.id ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
                  خروج
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
