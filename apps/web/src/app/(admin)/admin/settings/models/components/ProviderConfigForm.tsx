"use client";

import { useState, useEffect } from "react";
import { Button } from "@/components/ui/admin/button";
import { Input } from "@/components/ui/admin/input";
import { Badge } from "@/components/ui/admin/badge";
import { Plus, X, CheckCircle2, XCircle, Loader2, Zap } from "lucide-react";
import { saveProviderConfig, removeProvider, testProviderConnection } from "../actions";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/admin/select";

const PRESET_PROVIDERS = [
  { name: "OpenAI", baseUrl: "https://api.openai.com/v1", color: "bg-emerald-500" },
  { name: "Google", baseUrl: "https://generativelanguage.googleapis.com/v1beta", color: "bg-blue-500" },
  { name: "OpenRouter", baseUrl: "https://openrouter.ai/api/v1", color: "bg-violet-500" },
  { name: "Liara", baseUrl: "https://ai.liara.ir/api/v1", color: "bg-teal-600" },
  { name: "9Router", baseUrl: "http://localhost:20128/v1", color: "bg-orange-500" },
  { name: "Custom", baseUrl: "", color: "bg-gray-500" },
];

function getProviderColor(name: string) {
  return PRESET_PROVIDERS.find((p) => p.name === name)?.color ?? "bg-gray-500";
}

function getProviderInitial(name: string) {
  return (name || "?").charAt(0).toUpperCase();
}

export function ProviderConfigForm({
  initialProviders,
  providers: propProviders,
}: {
  initialProviders?: any[];
  providers?: any[];
}) {
  const [providers, setProviders] = useState(initialProviders || propProviders || []);

  // Synchronize internal state when server props update (e.g. after revalidatePath or page navigation)
  useEffect(() => {
    if (initialProviders || propProviders) {
      setProviders(initialProviders || propProviders || []);
    }
  }, [initialProviders, propProviders]);
  const [loadingTestId, setLoadingTestId] = useState<string | null>(null);
  const [loadingSaveId, setLoadingSaveId] = useState<string | null>(null);
  const [testResults, setTestResults] = useState<Record<string, { success: boolean; msg: string }>>({});

  const addProvider = () => {
    setProviders([
      ...providers,
      {
        id: `temp-${Date.now()}`,
        name: "Custom",
        baseUrl: "",
        apiKey: "",
        isActive: true,
        isNew: true,
      },
    ]);
  };

  const updateProvider = (index: number, key: string, val: any) => {
    const newProviders = [...providers];
    newProviders[index] = { ...newProviders[index], [key]: val };
    if (key === "name") {
      const preset = PRESET_PROVIDERS.find((p) => p.name === val);
      if (preset && preset.name !== "Custom") {
        newProviders[index].baseUrl = preset.baseUrl;
      }
    }
    setProviders(newProviders);
  };

  const handleSave = async (index: number) => {
    const p = providers[index];
    setLoadingSaveId(p.id);
    const res = await saveProviderConfig({
      id: p.isNew ? undefined : p.id,
      name: p.name,
      baseUrl: p.baseUrl,
      apiKey: p.apiKey,
      isActive: p.isActive,
    });
    setLoadingSaveId(null);
    if (res.success) {
      alert("Provider saved successfully.");
    } else {
      alert("Failed to save: " + res.error);
    }
  };

  const handleRemove = async (index: number) => {
    const p = providers[index];
    if (!p.isNew) {
      if (!confirm("Are you sure you want to remove this provider?")) return;
      await removeProvider(p.id);
    }
    const newProviders = [...providers];
    newProviders.splice(index, 1);
    setProviders(newProviders);
  };

  const handleTest = async (index: number) => {
    const p = providers[index];
    setLoadingTestId(p.id);
    const res = await testProviderConnection(p.name, p.baseUrl, p.apiKey);
    setTestResults({
      ...testResults,
      [p.id]: {
        success: res.success,
        msg: res.success ? "اتصال برقرار است" : res.error || "خطا در برقراری اتصال",
      },
    });
    setLoadingTestId(null);
  };

  return (
    <div className="space-y-3 text-right" dir="rtl">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-base font-semibold text-foreground">ارائه‌دهندگان هوش مصنوعی (AI Providers)</h2>
          <p className="text-xs text-muted-foreground mt-0.5">
            پیکربندی کلیدهای API و اندپوینت‌های هر ارائه‌دهنده
          </p>
        </div>
        <Button
          size="sm"
          onClick={addProvider}
          className="h-8 gap-1.5 text-xs font-medium"
        >
          <Plus className="w-3.5 h-3.5 ml-1" />
          افزودن ارائه‌دهنده
        </Button>
      </div>

      {/* Provider Cards */}
      {providers.length === 0 && (
        <div className="flex flex-col items-center justify-center py-10 border border-dashed rounded-xl text-center">
          <Zap className="w-8 h-8 text-muted-foreground/40 mb-3" />
          <p className="text-sm font-medium text-muted-foreground">هیچ ارائه‌دهنده‌ای پیکربندی نشده است</p>
          <p className="text-xs text-muted-foreground/70 mt-1">یک ارائه‌دهنده برای فعال‌سازی مدل‌های هوش مصنوعی اضافه کنید</p>
        </div>
      )}

      <div className="space-y-2">
        {providers.map((p: any, index: number) => {
          const isCustom =
            !PRESET_PROVIDERS.find((preset) => preset.name === p.name) || p.name === "Custom";
          const testResult = testResults[p.id];

          return (
            <div
              key={p.id}
              className="group relative bg-card border border-border rounded-xl p-4 hover:border-primary/30 transition-colors"
            >
              {/* Top row: avatar + name selector + status + actions */}
              <div className="flex items-start gap-3">
                {/* Provider avatar */}
                <div
                  className={`shrink-0 w-9 h-9 rounded-lg ${getProviderColor(p.name)} flex items-center justify-center text-white text-sm font-bold shadow-sm`}
                >
                  {getProviderInitial(p.name)}
                </div>

                {/* Name + fields */}
                <div className="flex-1 min-w-0 space-y-3">
                  {/* Row 1: name selector + status badge + action buttons */}
                  <div className="flex items-center gap-2 flex-wrap">
                    {/* Provider select */}
                    <Select
                      value={
                        PRESET_PROVIDERS.find((preset) => preset.name === p.name)
                          ? p.name
                          : "Custom"
                      }
                      onValueChange={(val) => updateProvider(index, "name", val)}
                    >
                      <SelectTrigger className="h-8 w-36 text-xs font-medium border-border/60">
                        <SelectValue placeholder="انتخاب ارائه‌دهنده" />
                      </SelectTrigger>
                      <SelectContent dir="rtl">
                        {PRESET_PROVIDERS.map((preset) => (
                          <SelectItem key={preset.name} value={preset.name} className="text-xs">
                            {preset.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>

                    {/* Custom name input */}
                    {isCustom && (
                      <Input
                        className="h-8 w-36 text-xs border-border/60"
                        placeholder="نام ارائه‌دهنده"
                        value={p.name === "Custom" ? "" : p.name}
                        onChange={(e) => updateProvider(index, "name", e.target.value)}
                      />
                    )}

                    {/* Status badge */}
                    <Badge
                      variant={p.isActive ? "default" : "secondary"}
                      className={`text-[10px] h-5 px-2 cursor-pointer select-none ${
                        p.isActive
                          ? "bg-emerald-500/10 text-emerald-600 border-emerald-500/20 hover:bg-emerald-500/20"
                          : "bg-muted text-muted-foreground hover:bg-muted/80"
                      }`}
                      onClick={() => updateProvider(index, "isActive", !p.isActive)}
                    >
                      {p.isActive ? "فعال" : "غیرفعال"}
                    </Badge>

                    {/* Test result indicator */}
                    {testResult && (
                      <div className="flex items-center gap-1" title={testResult.msg}>
                        {testResult.success ? (
                          <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                        ) : (
                          <XCircle className="w-4 h-4 text-destructive" />
                        )}
                        <span
                          className={`text-[10px] font-medium ${
                            testResult.success ? "text-emerald-600" : "text-destructive"
                          }`}
                        >
                          {testResult.success ? "موفق" : "ناموفق"}
                        </span>
                      </div>
                    )}

                    {/* Spacer */}
                    <div className="flex-1" />

                    {/* Action buttons */}
                    <div className="flex items-center gap-1.5">
                      <Button
                        variant="outline"
                        size="sm"
                        className="h-7 px-2.5 text-xs gap-1 border-border/60"
                        onClick={() => handleTest(index)}
                        disabled={loadingTestId === p.id || !p.name}
                      >
                        {loadingTestId === p.id ? (
                          <Loader2 className="w-3 h-3 animate-spin" />
                        ) : (
                          <Zap className="w-3 h-3 ml-1" />
                        )}
                        تست اتصال
                      </Button>
                      <Button
                        size="sm"
                        className="h-7 px-2.5 text-xs"
                        onClick={() => handleSave(index)}
                        disabled={loadingSaveId === p.id || !p.name}
                      >
                        {loadingSaveId === p.id ? (
                          <Loader2 className="w-3 h-3 animate-spin ml-1" />
                        ) : null}
                        ذخیره
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                        onClick={() => handleRemove(index)}
                      >
                        <X className="w-3.5 h-3.5" />
                      </Button>
                    </div>
                  </div>

                  {/* Row 2: Base URL + API Key */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2" dir="ltr">
                    <div className="space-y-1 text-right">
                      <label className="text-[10px] font-semibold tracking-wide text-muted-foreground block">
                        Base URL (اندپوینت پایه)
                      </label>
                      <Input
                        className="h-8 text-xs font-mono border-border/60 bg-muted/30 text-left"
                        placeholder="https://api.example.com/v1"
                        value={p.baseUrl || ""}
                        onChange={(e) => updateProvider(index, "baseUrl", e.target.value)}
                        dir="ltr"
                      />
                    </div>
                    <div className="space-y-1 text-right">
                      <label className="text-[10px] font-semibold tracking-wide text-muted-foreground block">
                        API Key (کلید دسترسی)
                      </label>
                      <Input
                        className="h-8 text-xs font-mono border-border/60 bg-muted/30 text-left"
                        type="password"
                        placeholder="sk-••••••••••••••••"
                        value={p.apiKey || ""}
                        onChange={(e) => updateProvider(index, "apiKey", e.target.value)}
                        dir="ltr"
                      />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
