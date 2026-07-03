"use client";

import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { Settings, Coins, CreditCard, Save } from "lucide-react";

export default function AdminSettingsPage() {
  const [currency, setCurrency] = useState("IRR");
  const [merchantId, setMerchantId] = useState("");
  const [zarinpalActive, setZarinpalActive] = useState(true);
  const [zarinpalSandbox, setZarinpalSandbox] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [checking, setChecking] = useState(false);

  useEffect(() => {
    const fetchSettings = async () => {
      try {
        const response = await fetch("/api/settings");
        if (response.ok) {
          const data = await response.json();
          if (data.currency) {
            setCurrency(data.currency);
          }
          if (data.zarinpalMerchantId) {
            setMerchantId(data.zarinpalMerchantId);
          }
          if (data.zarinpalActive !== undefined) {
            setZarinpalActive(data.zarinpalActive !== "false");
          }
          if (data.zarinpalSandbox !== undefined) {
            setZarinpalSandbox(data.zarinpalSandbox === "true");
          }
        } else {
          toast.error("Failed to load settings");
        }
      } catch (error) {
        console.error("Error loading settings:", error);
        toast.error("An error occurred while loading settings");
      } finally {
        setLoading(false);
      }
    };

    fetchSettings();
  }, []);

  const handleSave = async () => {
    setSaving(true);
    try {
      const response = await fetch("/api/settings", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          settings: {
            currency: currency,
            zarinpalMerchantId: merchantId,
            zarinpalActive: String(zarinpalActive),
            zarinpalSandbox: String(zarinpalSandbox),
          }
        }),
      });

      if (response.ok) {
        toast.success("All settings saved successfully");
      } else {
        toast.error("Failed to save settings");
      }
    } catch (error) {
      console.error("Error saving settings:", error);
      toast.error("An error occurred while saving settings");
    } finally {
      setSaving(false);
    }
  };

  const handleCheckMerchant = async () => {
    if (merchantId.trim().length !== 36) {
      toast.error("کد درگاه باید دقیقا ۳۶ کاراکتر باشد.");
      return;
    }
    setChecking(true);
    try {
      const response = await fetch("/api/admin/settings/check-zarinpal", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ merchantId }),
      });

      if (response.ok) {
        const data = await response.json();
        if (data.success) {
          toast.success(data.message);
        } else {
          toast.error(data.message || "کد مرچنت نامعتبر است.");
        }
      } else {
        toast.error("خطا در برقراری ارتباط با سرور");
      }
    } catch (error) {
      console.error("Error checking merchant ID:", error);
      toast.error("خطا در بررسی کد مرچنت");
    } finally {
      setChecking(false);
    }
  };

  if (loading) {
    return (
      <div className="p-6">
        <div className="mb-8">
          <h1 className="text-3xl font-bold flex items-center gap-2">
            <Settings className="h-8 w-8 animate-spin" />
            Settings
          </h1>
          <p className="text-gray-600">Loading settings...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 font-sans">
      {/* Header and Save Button */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 mb-8 border-b pb-6">
        <div>
          <h1 className="text-3xl font-bold flex items-center gap-2">
            <Settings className="h-8 w-8 text-[#004e75]" />
            Global Settings
          </h1>
          <p className="text-gray-600">Configure global settings for your Jahat platform</p>
        </div>
        <Button 
          onClick={handleSave} 
          disabled={saving} 
          className="bg-[#004e75] hover:bg-[#003d5c] text-white font-bold py-5 px-6 rounded-xl shadow-md transition-all flex items-center gap-2"
        >
          <Save className="h-4.5 w-4.5" />
          {saving ? "Saving Changes..." : "Save All Settings"}
        </Button>
      </div>

      <div className="space-y-6">
        {/* Currency Settings */}
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <Coins className="h-5 w-5 text-amber-500" />
              <CardTitle>Currency Settings</CardTitle>
            </div>
            <CardDescription>
              Choose the global currency displayed on course lists and detail pages.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                Primary Site Currency
              </label>
              <select
                value={currency}
                onChange={(e) => setCurrency(e.target.value)}
                className="w-full md:w-1/2 p-2 border border-gray-300 rounded-md bg-background focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              >
                <option value="IRR">IRR (Iranian Rial - ریال)</option>
                <option value="IRT">IRT (Iranian Toman - تومان)</option>
              </select>
              <p className="text-xs text-gray-500 mt-1">
                Note: Course prices in the database are stored in Rials (IRR). If set to Toman (IRT), values will be divided by 10 for display purposes.
              </p>
            </div>
          </CardContent>
        </Card>

        {/* ZarinPal Gateway Settings */}
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <CreditCard className="h-5 w-5 text-[#219ebc]" />
              <CardTitle>ZarinPal Payment Gateway</CardTitle>
            </div>
            <CardDescription>
              Configure the ZarinPal payment gateway credentials for processing student course orders.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            {/* Status Toggle & Sandbox Toggle */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Active Toggle */}
              <div className="flex items-center justify-between p-4 bg-slate-50 rounded-2xl border border-slate-100/50">
                <div className="space-y-0.5">
                  <Label htmlFor="gateway-status" className="font-bold text-slate-800 text-xs sm:text-sm">
                    Payment Gateway Status
                  </Label>
                  <p className="text-[10px] sm:text-xs text-slate-500 font-medium">
                    Toggle to enable or disable the ZarinPal payment gateway globally.
                  </p>
                </div>
                <div className="flex items-center space-x-2">
                  <Switch
                    id="gateway-status"
                    checked={zarinpalActive}
                    onCheckedChange={setZarinpalActive}
                  />
                  <span className={`text-xs font-bold ${zarinpalActive ? "text-green-600" : "text-red-500"}`}>
                    {zarinpalActive ? "Active" : "Inactive"}
                  </span>
                </div>
              </div>

              {/* Sandbox Toggle */}
              <div className="flex items-center justify-between p-4 bg-slate-50 rounded-2xl border border-slate-100/50">
                <div className="space-y-0.5">
                  <Label htmlFor="sandbox-status" className="font-bold text-slate-800 text-xs sm:text-sm">
                    Sandbox Testing Mode
                  </Label>
                  <p className="text-[10px] sm:text-xs text-slate-500 font-medium">
                    Toggle sandbox test environments (using sandbox.zarinpal.com endpoints).
                  </p>
                </div>
                <div className="flex items-center space-x-2">
                  <Switch
                    id="sandbox-status"
                    checked={zarinpalSandbox}
                    onCheckedChange={setZarinpalSandbox}
                  />
                  <span className={`text-xs font-bold ${zarinpalSandbox ? "text-amber-500" : "text-slate-500"}`}>
                    {zarinpalSandbox ? "Sandbox ON" : "Sandbox OFF"}
                  </span>
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <label className="block text-sm font-medium text-slate-700 dark:text-gray-300">
                Merchant ID
              </label>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  value={merchantId}
                  onChange={(e) => setMerchantId(e.target.value)}
                  placeholder="e.g. xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"
                  className="flex-1 max-w-md p-2 border border-gray-300 rounded-md bg-background focus:ring-2 focus:ring-blue-500 focus:border-blue-500 font-mono text-sm"
                />
                <Button 
                  onClick={handleCheckMerchant} 
                  disabled={checking || merchantId.trim().length !== 36}
                  variant="outline"
                  className="border-2 border-[#219ebc] text-[#219ebc] hover:bg-cyan-50 font-bold px-4"
                >
                  {checking ? "Checking..." : "Verify Connection"}
                </Button>
              </div>
              <p className="text-xs text-gray-500 mt-1">
                Enter your 36-character ZarinPal Merchant ID. Leave empty or set to an invalid length to bypass with simulated mock transactions for local testing.
              </p>
            </div>
          </CardContent>
        </Card>

      </div>
    </div>
  );
}
