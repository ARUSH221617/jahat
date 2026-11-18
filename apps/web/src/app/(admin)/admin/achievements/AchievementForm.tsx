"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Award, Loader2, Save, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/admin/button";
import { Input } from "@/components/ui/admin/input";
import { Label } from "@/components/ui/admin/label";
import { Textarea } from "@/components/ui/admin/textarea";
import { Switch } from "@/components/ui/admin/switch";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/admin/dialog";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/admin/popover";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/admin/select";
import {
  ACHIEVEMENT_COLOR_PRESETS,
  ACHIEVEMENT_CONDITION_TYPES,
  ACHIEVEMENT_ICON_OPTIONS,
} from "@/lib/achievements";
import { AchievementBadge } from "./achievement-badge";

export interface AchievementFormData {
  id?: string;
  code: string;
  title: string;
  description: string;
  icon: string;
  color: string;
  xpReward: number;
  gemsReward: number;
  conditionType: string;
  conditionValue: number;
  isActive: boolean;
  order: number;
}

interface AchievementFormProps {
  initialData?: AchievementFormData | null;
  isEditing?: boolean;
}

const DEFAULT_FORM: AchievementFormData = {
  code: "",
  title: "",
  description: "",
  icon: "emoji_events_rounded",
  color: "#3B82F6",
  xpReward: 50,
  gemsReward: 5,
  conditionType: "MANUAL",
  conditionValue: 1,
  isActive: true,
  order: 0,
};

export function AchievementForm({
  initialData,
  isEditing = false,
}: AchievementFormProps) {
  const router = useRouter();
  const [form, setForm] = useState<AchievementFormData>({
    ...DEFAULT_FORM,
    ...(initialData || {}),
  });
  const [customIcon, setCustomIcon] = useState<string>(
    initialData?.icon && /^https?:|^data:image/.test(initialData.icon)
      ? initialData.icon
      : ""
  );
  const [iconAiPrompt, setIconAiPrompt] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [isGeneratingIcon, setIsGeneratingIcon] = useState(false);
  const [isFormAiOpen, setIsFormAiOpen] = useState(false);
  const [formAiPrompt, setFormAiPrompt] = useState("");
  const [isGeneratingForm, setIsGeneratingForm] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const selectedCondition = useMemo(
    () =>
      ACHIEVEMENT_CONDITION_TYPES.find(
        (condition) => condition.value === form.conditionType
      ) || ACHIEVEMENT_CONDITION_TYPES[0],
    [form.conditionType]
  );

  const update = <K extends keyof AchievementFormData>(
    key: K,
    value: AchievementFormData[K]
  ) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const handleFormAiFill = async () => {
    if (!formAiPrompt.trim()) return;
    setIsGeneratingForm(true);
    try {
      const fields = [
        { name: "code", label: "کد یکتا", type: "text" },
        { name: "title", label: "عنوان", type: "text" },
        { name: "description", label: "توضیحات", type: "textarea" },
        { name: "icon", label: "آیکون (نام یا URL)", type: "text" },
        { name: "color", label: "رنگ هگز", type: "text" },
        { name: "xpReward", label: "پاداش XP", type: "number" },
        { name: "gemsReward", label: "پاداش الماس", type: "number" },
        {
          name: "conditionType",
          label: "نوع شرط",
          type: "select",
          options: ACHIEVEMENT_CONDITION_TYPES.map((condition) => ({
            label: condition.label,
            value: condition.value,
          })),
        },
        { name: "conditionValue", label: "آستانه", type: "number" },
        { name: "order", label: "ترتیب", type: "number" },
        { name: "isActive", label: "فعال", type: "switch" },
      ];

      const response = await fetch("/api/admin/ai-fill", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "form",
          formTitle: "Achievement",
          fields,
          prompt: formAiPrompt.trim(),
          currentValues: form,
        }),
      });

      const result = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(result?.error || "پر کردن فرم با هوش مصنوعی ناموفق بود.");
      }

      const data = result?.data || {};
      setForm((prev) => ({
        ...prev,
        code: data.code ? String(data.code).toUpperCase() : prev.code,
        title: data.title ? String(data.title) : prev.title,
        description: data.description ? String(data.description) : prev.description,
        color: data.color ? String(data.color) : prev.color,
        xpReward:
          data.xpReward !== undefined
            ? Number(data.xpReward) || prev.xpReward
            : prev.xpReward,
        gemsReward:
          data.gemsReward !== undefined
            ? Number(data.gemsReward) || prev.gemsReward
            : prev.gemsReward,
        conditionType: data.conditionType
          ? String(data.conditionType)
          : prev.conditionType,
        conditionValue:
          data.conditionValue !== undefined
            ? Number(data.conditionValue) || prev.conditionValue
            : prev.conditionValue,
        order: data.order !== undefined ? Number(data.order) || prev.order : prev.order,
        isActive:
          data.isActive !== undefined ? Boolean(data.isActive) : prev.isActive,
      }));

      if (data.icon) {
        const value = String(data.icon);
        if (/^https?:|^data:image/.test(value)) {
          setCustomIcon(value);
        } else {
          setForm((prev) => ({ ...prev, icon: value }));
        }
      }

      toast.success("فیلدها با هوش مصنوعی تکمیل شدند.");
      setIsFormAiOpen(false);
      setFormAiPrompt("");
    } catch (generationError: any) {
      toast.error(
        generationError?.message || "پر کردن فرم با هوش مصنوعی ناموفق بود."
      );
    } finally {
      setIsGeneratingForm(false);
    }
  };

  const handleGenerateIcon = async () => {
    if (!iconAiPrompt.trim()) return;

    setIsGeneratingIcon(true);
    try {
      const response = await fetch("/api/admin/generate-svg", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt: `A clean, modern, flat vector icon for an achievement badge: ${iconAiPrompt.trim()}. Centered, simple, minimal detail, single dominant color, no text, no background.`,
          title: form.title || "achievement icon",
        }),
      });

      const result = await response.json().catch(() => ({}));
      if (!response.ok || !result?.success || !result?.url) {
        throw new Error(result?.error || "تولید آیکون با خطا مواجه شد.");
      }

      setCustomIcon(String(result.url));
      setIconAiPrompt("");
      toast.success("آیکون با هوش مصنوعی تولید شد.");
    } catch (generationError: any) {
      toast.error(generationError?.message || "تولید آیکون ناموفق بود.");
    } finally {
      setIsGeneratingIcon(false);
    }
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);

    if (!form.code.trim() || !form.title.trim() || !form.description.trim()) {
      setError("کد، عنوان و توضیحات دستاورد الزامی هستند.");
      return;
    }

    setIsSaving(true);
    try {
      const payload = {
        code: form.code.trim().toUpperCase(),
        title: form.title.trim(),
        description: form.description.trim(),
        icon: customIcon.trim() || form.icon,
        color: form.color,
        xpReward: Number(form.xpReward) || 0,
        gemsReward: Number(form.gemsReward) || 0,
        conditionType: form.conditionType,
        conditionValue: Number(form.conditionValue) || 0,
        isActive: form.isActive,
        order: Number(form.order) || 0,
      };

      const response = await fetch(
        isEditing && form.id
          ? `/api/admin/achievements/${form.id}`
          : "/api/admin/achievements",
        {
          method: isEditing && form.id ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }
      );

      if (!response.ok) {
        const result = await response.json().catch(() => ({}));
        const message =
          result.error ||
          result?.details?.fieldErrors?.code?.[0] ||
          "ذخیره دستاورد با خطا مواجه شد.";
        throw new Error(message);
      }

      toast.success(
        isEditing
          ? "دستاورد با موفقیت ویرایش شد"
          : "دستاورد با موفقیت ایجاد شد"
      );
      router.push("/admin/achievements");
      router.refresh();
    } catch (submitError: any) {
      const message = submitError?.message || "خطا در ذخیره دستاورد";
      setError(message);
      toast.error(message);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="grid grid-cols-1 lg:grid-cols-[1fr_360px] gap-6 items-start"
    >
      <div className="rounded-[28px] bg-card border border-border/70 p-5 sm:p-7 shadow-xs space-y-6">
        <div className="flex items-center justify-between gap-3 pb-4 border-b border-border/60">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-[16px] bg-[#0381fe]/10 text-[#0381fe] flex items-center justify-center">
              <Award className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-lg font-extrabold text-foreground">
                {isEditing ? "ویرایش دستاورد" : "ایجاد دستاورد جدید"}
              </h1>
              <p className="text-xs text-muted-foreground mt-0.5">
                تنظیم شرط آزادسازی، آیکون، رنگ و پاداش نشان گیمیفیکیشن
              </p>
            </div>
          </div>
          <Button
            type="button"
            variant="outline"
            className="rounded-full h-10 px-4 text-xs shrink-0"
            onClick={() => setIsFormAiOpen(true)}
          >
            <Sparkles className="w-4 h-4 ml-1.5 text-[#7122fa]" />
            پر کردن با هوش مصنوعی
          </Button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label htmlFor="code">کد یکتا (Code)</Label>
            <Input
              id="code"
              value={form.code}
              onChange={(event) =>
                update("code", event.target.value.toUpperCase())
              }
              placeholder="مثلاً: FIRST_EXAM"
              className="font-mono tracking-wider uppercase"
              dir="ltr"
              disabled={Boolean(isEditing && initialData?.id)}
            />
            {isEditing && (
              <p className="text-[11px] text-muted-foreground">
                تغییر کد روی کلیدهای پایدار کلاینت موبایل اثر می‌گذارد؛ با
                احتیاط تغییر دهید.
              </p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="title">عنوان نمایشی</Label>
            <Input
              id="title"
              value={form.title}
              onChange={(event) => update("title", event.target.value)}
              placeholder="مثلاً: اولین آزمون"
            />
          </div>
        </div>

        <div className="space-y-2">
          <Label htmlFor="description">توضیحات</Label>
          <Textarea
            id="description"
            value={form.description}
            onChange={(event) => update("description", event.target.value)}
            placeholder="توضیح می‌دهد دانش‌آموز برای دریافت این نشان چه کاری باید انجام دهد..."
            rows={3}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label>آیکون نشان</Label>
            <Select
              value={form.icon}
              onValueChange={(value) => update("icon", value)}
            >
              <SelectTrigger>
                <SelectValue placeholder="انتخاب آیکون" />
              </SelectTrigger>
              <SelectContent className="max-h-72">
                {ACHIEVEMENT_ICON_OPTIONS.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    <span className="flex items-center gap-2">
                      <AchievementBadge
                        icon={option.value}
                        color={form.color}
                        size="sm"
                      />
                      {option.label}
                    </span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="color">رنگ نشان</Label>
            <div className="flex items-center gap-2">
              <Input
                id="color"
                value={form.color}
                onChange={(event) => update("color", event.target.value)}
                placeholder="#3B82F6"
                dir="ltr"
                className="font-mono"
              />
              <input
                type="color"
                aria-label="انتخاب رنگ"
                value={
                  /^#[0-9a-fA-F]{6}$/.test(form.color)
                    ? form.color
                    : "#3B82F6"
                }
                onChange={(event) => update("color", event.target.value)}
                className="h-10 w-12 rounded-[12px] border border-border/70 bg-transparent cursor-pointer"
              />
            </div>
            <div className="flex flex-wrap gap-1.5 pt-1">
              {ACHIEVEMENT_COLOR_PRESETS.map((color) => (
                <button
                  key={color}
                  type="button"
                  aria-label={`انتخاب رنگ ${color}`}
                  onClick={() => update("color", color)}
                  className="h-6 w-6 rounded-full border border-black/10 transition hover:scale-110"
                  style={{ backgroundColor: color }}
                />
              ))}
            </div>
          </div>
        </div>

        <div className="space-y-2">
          <Label htmlFor="customIcon">آیکون سفارشی یا تولیدشده با هوش مصنوعی (URL)</Label>
          <div className="flex items-center gap-2">
            <Input
              id="customIcon"
              value={customIcon}
              onChange={(event) => setCustomIcon(event.target.value)}
              placeholder="https://... یا data:image/svg+xml;base64,..."
              dir="ltr"
              className="font-mono text-xs flex-1"
            />
            <Popover>
              <PopoverTrigger asChild>
                <Button
                  type="button"
                  variant="outline"
                  className="rounded-full h-10 px-4 text-xs shrink-0"
                  disabled={isGeneratingIcon}
                >
                  {isGeneratingIcon ? (
                    <Loader2 className="w-4 h-4 ml-1.5 animate-spin" />
                  ) : (
                    <Sparkles className="w-4 h-4 ml-1.5 text-[#7122fa]" />
                  )}
                  {isGeneratingIcon ? "در حال تولید..." : "تولید با AI"}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-80 rounded-[18px] p-3 space-y-2" align="end">
                <p className="text-[11px] text-muted-foreground">
                  توضیح آیکون مورد نظر را بنویسید؛ هوش مصنوعی آن را تولید
                  می‌کند.
                </p>
                <textarea
                  value={iconAiPrompt}
                  onChange={(event) => setIconAiPrompt(event.target.value)}
                  placeholder="مثلاً: جام طلایی با شعله آبی"
                  className="w-full min-h-[70px] rounded-[12px] border border-border/70 bg-background px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-[#0381fe]/30"
                />
                <Button
                  type="button"
                  className="w-full text-xs h-8"
                  size="sm"
                  onClick={handleGenerateIcon}
                  disabled={isGeneratingIcon || !iconAiPrompt.trim()}
                >
                  {isGeneratingIcon ? (
                    <>
                      <Loader2 className="h-3 w-3 animate-spin ml-1" />
                      در حال تولید...
                    </>
                  ) : (
                    "تولید"
                  )}
                </Button>
              </PopoverContent>
            </Popover>
          </div>
          <p className="text-[11px] text-muted-foreground leading-relaxed">
            اگر این فیلد پر شود، بر آیکون انتخاب‌شده از لیست بالا اولویت دارد. برای
            پاک‌سازی، فیلد را خالی کنید تا از آیکون‌های پیش‌فرض استفاده شود.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label htmlFor="xpReward">پاداش XP</Label>
            <Input
              id="xpReward"
              type="number"
              min={0}
              value={form.xpReward}
              onChange={(event) =>
                update("xpReward", Number(event.target.value))
              }
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="gemsReward">پاداش الماس</Label>
            <Input
              id="gemsReward"
              type="number"
              min={0}
              value={form.gemsReward}
              onChange={(event) =>
                update("gemsReward", Number(event.target.value))
              }
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="space-y-2 sm:col-span-2">
            <Label>نوع شرط آزادسازی</Label>
            <Select
              value={form.conditionType}
              onValueChange={(value) => update("conditionType", value)}
            >
              <SelectTrigger>
                <SelectValue placeholder="انتخاب شرط" />
              </SelectTrigger>
              <SelectContent className="max-h-72">
                {ACHIEVEMENT_CONDITION_TYPES.map((condition) => (
                  <SelectItem key={condition.value} value={condition.value}>
                    {condition.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="text-[11px] text-muted-foreground leading-relaxed">
              {selectedCondition.description}
            </p>
          </div>

          <div className="space-y-2">
            <Label htmlFor="conditionValue">آستانه</Label>
            <Input
              id="conditionValue"
              type="number"
              min={0}
              value={form.conditionValue}
              onChange={(event) =>
                update("conditionValue", Number(event.target.value))
              }
              disabled={form.conditionType === "MANUAL"}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
          <div className="space-y-2">
            <Label htmlFor="order">ترتیب نمایش</Label>
            <Input
              id="order"
              type="number"
              min={0}
              value={form.order}
              onChange={(event) => update("order", Number(event.target.value))}
            />
          </div>

          <div className="flex items-center justify-between rounded-[18px] border border-border/70 bg-muted/30 px-4 py-3">
            <div>
              <div className="text-xs font-bold text-foreground">وضعیت فعال</div>
              <div className="text-[11px] text-muted-foreground">
                فقط دستاوردهای فعال در اپ موبایل نمایش داده می‌شوند.
              </div>
            </div>
            <Switch
              checked={form.isActive}
              onCheckedChange={(checked) => update("isActive", checked)}
            />
          </div>
        </div>

        {error && (
          <div className="rounded-[18px] border border-[#ff647c]/40 bg-[#ff647c]/10 px-4 py-3 text-xs text-[#ff647c] font-medium">
            {error}
          </div>
        )}

        <div className="flex items-center justify-end gap-2.5 pt-4 border-t border-border/60">
          <Button
            type="button"
            variant="outline"
            className="rounded-full h-10 px-5 text-xs"
            onClick={() => router.push("/admin/achievements")}
            disabled={isSaving}
          >
            انصراف
          </Button>
          <Button
            type="submit"
            disabled={isSaving}
            className="rounded-full h-10 px-6 text-xs bg-[#0381fe] hover:bg-[#006bd1]"
          >
            {isSaving ? (
              <Loader2 className="w-4 h-4 ml-1.5 animate-spin" />
            ) : (
              <Save className="w-4 h-4 ml-1.5" />
            )}
            {isSaving ? "در حال ذخیره..." : "ذخیره دستاورد"}
          </Button>
        </div>
      </div>

      <aside className="lg:sticky lg:top-6 space-y-4">
        <div className="rounded-[28px] bg-gradient-to-b from-card to-muted/40 border border-border/70 p-6 shadow-xs text-center space-y-4">
          <div className="flex items-center justify-center gap-2 text-xs font-bold text-muted-foreground">
            <Sparkles className="w-4 h-4 text-[#ffa100]" />
            پیش‌نمایش زنده نشان
          </div>

          <div className="flex justify-center">
            <AchievementBadge
              icon={customIcon.trim() || form.icon}
              color={form.color}
              size="lg"
              locked={!form.isActive}
            />
          </div>

          <div className="space-y-1">
            <h3 className="text-base font-extrabold text-foreground">
              {form.title || "عنوان دستاورد"}
            </h3>
            <p className="text-xs text-muted-foreground leading-relaxed">
              {form.description || "توضیحات دستاورد در اینجا نمایش داده می‌شود."}
            </p>
          </div>

          <div className="flex items-center justify-center gap-2 flex-wrap">
            <span className="px-3 py-1 rounded-full bg-[#ffa100]/10 text-[#ffa100] text-[11px] font-bold">
              {Number(form.xpReward || 0).toLocaleString("fa-IR")}+ XP
            </span>
            <span className="px-3 py-1 rounded-full bg-cyan-500/10 text-cyan-600 text-[11px] font-bold">
              {Number(form.gemsReward || 0).toLocaleString("fa-IR")}+ الماس
            </span>
          </div>

          <div className="pt-3 border-t border-border/50 text-[11px] text-muted-foreground">
            {selectedCondition.label}
            {form.conditionType !== "MANUAL" && selectedCondition.unit
              ? ` — آستانه ${Number(form.conditionValue || 0).toLocaleString(
                  "fa-IR"
                )} ${selectedCondition.unit}`
              : ""}
          </div>
        </div>

        <div className="rounded-[22px] border border-border/60 bg-muted/20 p-4 text-[11px] text-muted-foreground leading-relaxed">
          نشان‌ها پس از فراخوانی ارزیابی دستاوردها توسط سرور آزاد می‌شوند. برای
          نشان‌های دستی، از گزینه «دستی (اعطای مدیر)» استفاده کنید.
        </div>
      </aside>

      <Dialog open={isFormAiOpen} onOpenChange={setIsFormAiOpen}>
        <DialogContent className="max-w-lg rounded-[24px]">
          <DialogHeader>
            <DialogTitle className="text-base font-bold">
              پر کردن فرم با هوش مصنوعی
            </DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">
              توضیح دهید چه نوع دستاوردی می‌خواهید؛ هوش مصنوعی فیلدها را تکمیل
              می‌کند.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <textarea
              value={formAiPrompt}
              onChange={(event) => setFormAiPrompt(event.target.value)}
              placeholder="مثلاً: یک نشان برای دانش‌آموزانی که ۱۰ آزمون کامل داده‌اند با رنگ طلایی و آیکون جام..."
              className="w-full min-h-[120px] rounded-[18px] border border-border/70 bg-card px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-[#0381fe]/30"
            />
          </div>
          <DialogFooter className="gap-2 sm:justify-start">
            <Button
              type="button"
              variant="outline"
              className="rounded-full h-9 px-4 text-xs"
              onClick={() => setIsFormAiOpen(false)}
              disabled={isGeneratingForm}
            >
              انصراف
            </Button>
            <Button
              type="button"
              className="rounded-full h-9 px-5 text-xs bg-[#0381fe] hover:bg-[#006bd1]"
              onClick={handleFormAiFill}
              disabled={isGeneratingForm || !formAiPrompt.trim()}
            >
              {isGeneratingForm ? (
                <Loader2 className="w-4 h-4 ml-1.5 animate-spin" />
              ) : (
                <Sparkles className="w-4 h-4 ml-1.5" />
              )}
              {isGeneratingForm ? "در حال تولید..." : "تولید و اعمال"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </form>
  );
}
