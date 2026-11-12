"use client";

import { useState, useEffect } from "react";
import { Button } from "@/components/ui/admin/button";
import { Switch } from "@/components/ui/admin/switch";
import { Label } from "@/components/ui/admin/label";
import { Badge } from "@/components/ui/admin/badge";
import { toast } from "sonner";
import {
  Settings,
  Coins,
  CreditCard,
  Save,
  ShieldCheck,
  ShieldAlert,
  MessageSquare,
  Send,
  Bot,
  Database,
  Globe,
  Check,
  ChevronsUpDown,
  SlidersHorizontal,
  ChevronLeft,
} from "lucide-react";
import Link from "next/link";
import {
  LANGUAGES,
  DEFAULT_AI_LANGUAGE,
  getLanguageByCode,
} from "@/lib/languages";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/admin/popover";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/admin/command";
import { cn } from "@/lib/utils";

export default function AdminSettingsPage() {
  const [currency, setCurrency] = useState("IRR");

  // Zarinpal
  const [merchantId, setMerchantId] = useState("");
  const [zarinpalActive, setZarinpalActive] = useState(true);
  const [zarinpalSandbox, setZarinpalSandbox] = useState(false);

  // Bale OTP
  const [baleActive, setBaleActive] = useState(true);
  const [baleUsername, setBaleUsername] = useState("");
  const [balePassword, setBalePassword] = useState("");

  // Telegram Bot OTP
  const [telegramOtpActive, setTelegramOtpActive] = useState(true);
  const [telegramBotToken, setTelegramBotToken] = useState("");
  const [telegramBotUsername, setTelegramBotUsername] = useState("jahatedubot");
  const [telegramProxy, setTelegramProxy] = useState("");

  // Melipayamak OTP
  const [melipayamakActive, setMelipayamakActive] = useState(false);
  const [melipayamakUsername, setMelipayamakUsername] = useState("");
  const [melipayamakPassword, setMelipayamakPassword] = useState("");
  const [melipayamakApiKey, setMelipayamakApiKey] = useState("");
  const [melipayamakCallerNumber, setMelipayamakCallerNumber] = useState("");
  const [melipayamakSmsPatternCode, setMelipayamakSmsPatternCode] = useState("");

  // Vercel Blob
  const [blobStoreId, setBlobStoreId] = useState("");
  const [blobReadWriteToken, setBlobReadWriteToken] = useState("");

  // S3 Storage
  const [s3Endpoint, setS3Endpoint] = useState("");
  const [s3AccessKeyId, setS3AccessKeyId] = useState("");
  const [s3SecretAccessKey, setS3SecretAccessKey] = useState("");
  const [s3BucketName, setS3BucketName] = useState("");
  const [s3Region, setS3Region] = useState("us-east-1");
  const [s3ForcePathStyle, setS3ForcePathStyle] = useState(true);

  // Redis
  const [redisUrl, setRedisUrl] = useState("");

  // AI Output Language
  const [aiOutputLanguage, setAiOutputLanguage] = useState(DEFAULT_AI_LANGUAGE);
  const [langComboboxOpen, setLangComboboxOpen] = useState(false);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [checking, setChecking] = useState(false);

  useEffect(() => {
    const fetchAll = async () => {
      try {
        const settingsRes = await fetch("/api/settings");

        if (settingsRes.ok) {
          const data = await settingsRes.json();
          setCurrency(data.currency || "IRR");
          setMerchantId(data.merchantId || data.zarinpalMerchantId || "");
          setZarinpalActive(data.zarinpalActive === undefined ? true : String(data.zarinpalActive) === "true");
          setZarinpalSandbox(String(data.zarinpalSandbox) === "true");
          setBaleActive(data.baleActive === undefined ? true : String(data.baleActive) === "true");
          setBaleUsername(data.baleUsername || "");
          setBalePassword(data.balePassword || data.baleGatewayPassword || "");

          setTelegramOtpActive(data.telegramOtpActive === undefined ? true : String(data.telegramOtpActive) === "true");
          setTelegramBotToken(data.telegramBotToken || "");
          setTelegramBotUsername(data.telegramBotUsername || "jahatedubot");
          setTelegramProxy(data.telegramProxy || data.TELEGRAM_PROXY || "");
          setMelipayamakActive(String(data.melipayamakActive) === "true");
          setMelipayamakUsername(data.melipayamakUsername || "");
          setMelipayamakPassword(data.melipayamakPassword || "");
          setMelipayamakApiKey(data.melipayamakApiKey || "");
          setMelipayamakCallerNumber(data.melipayamakCallerNumber || "");
          setMelipayamakSmsPatternCode(data.melipayamakSmsPatternCode || "");
          setBlobStoreId(data.blobStoreId || data.BLOB_STORE_ID || "");
          setBlobReadWriteToken(data.blobReadWriteToken || data.BLOB_READ_WRITE_TOKEN || "");
          setS3Endpoint(data.s3Endpoint || data.S3_ENDPOINT || "");
          setS3AccessKeyId(data.s3AccessKeyId || data.S3_ACCESS_KEY_ID || "");
          setS3SecretAccessKey(data.s3SecretAccessKey || data.S3_SECRET_ACCESS_KEY || "");
          setS3BucketName(data.s3BucketName || data.S3_BUCKET_NAME || "");
          setS3Region(data.s3Region || data.S3_REGION || "us-east-1");
          setS3ForcePathStyle(data.s3ForcePathStyle === undefined && data.S3_FORCE_PATH_STYLE === undefined ? true : String(data.s3ForcePathStyle ?? data.S3_FORCE_PATH_STYLE) !== "false");
          setRedisUrl(data.redisUrl || data.REDIS_URL || "");
          setAiOutputLanguage(data.aiOutputLanguage || DEFAULT_AI_LANGUAGE);
        }
      } catch (error) {
        console.error("Error fetching settings:", error);
        toast.error("خطا در دریافت اطلاعات تنظیمات");
      } finally {
        setLoading(false);
      }
    };

    fetchAll();
  }, []);

  const handleSave = async () => {
    setSaving(true);
    try {
      const response = await fetch("/api/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          settings: {
            currency,
            merchantId,
            zarinpalMerchantId: merchantId,
            zarinpalActive: String(zarinpalActive),
            zarinpalSandbox: String(zarinpalSandbox),
            baleActive: String(baleActive),
            baleUsername,
            balePassword,
            baleGatewayPassword: balePassword,
            telegramOtpActive: String(telegramOtpActive),
            telegramBotToken,
            telegramBotUsername,
            telegramProxy,
            melipayamakActive: String(melipayamakActive),
            melipayamakUsername,
            melipayamakPassword,
            melipayamakApiKey,
            melipayamakCallerNumber,
            melipayamakSmsPatternCode,
            blobStoreId,
            BLOB_STORE_ID: blobStoreId,
            blobReadWriteToken,
            BLOB_READ_WRITE_TOKEN: blobReadWriteToken,
            s3Endpoint,
            S3_ENDPOINT: s3Endpoint,
            s3AccessKeyId,
            S3_ACCESS_KEY_ID: s3AccessKeyId,
            s3SecretAccessKey,
            S3_SECRET_ACCESS_KEY: s3SecretAccessKey,
            s3BucketName,
            S3_BUCKET_NAME: s3BucketName,
            s3Region,
            S3_REGION: s3Region,
            s3ForcePathStyle: String(s3ForcePathStyle),
            S3_FORCE_PATH_STYLE: String(s3ForcePathStyle),
            redisUrl,
            REDIS_URL: redisUrl,
            aiOutputLanguage,
          },
        }),
      });

      if (response.ok) {
        toast.success("تنظیمات با موفقیت ذخیره شدند");
      } else {
        toast.error("خطا در ذخیره تنظیمات");
      }
    } catch (error) {
      console.error("Error saving settings:", error);
      toast.error("خطا در برقراری ارتباط با سرور");
    } finally {
      setSaving(false);
    }
  };

  const handleCheckMerchantId = async () => {
    if (!merchantId) {
      toast.error("لطفاً کد مرچنت را وارد کنید");
      return;
    }
    setChecking(true);
    try {
      const response = await fetch("/api/admin/settings/check-zarinpal", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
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
      <div className="p-6 md:p-10 space-y-6 max-w-7xl mx-auto" dir="rtl">
        <div className="rounded-[32px] bg-gradient-to-b from-card to-muted/40 border border-border/80 p-8 shadow-xs animate-pulse space-y-4">
          <div className="h-4 w-32 bg-muted rounded-full" />
          <div className="h-8 w-64 bg-muted rounded-2xl" />
          <div className="h-4 w-96 bg-muted rounded-full" />
        </div>
      </div>
    );
  }

  return (
    <div className="p-4 sm:p-6 md:p-8 space-y-8 max-w-7xl mx-auto font-sans text-right" dir="rtl">
      {/* Samsung One UI Hero / Header Banner */}
      <section className="rounded-[32px] bg-gradient-to-b from-card to-muted/40 border border-border/80 p-6 sm:p-8 shadow-xs space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2">
            <span className="text-[11px] font-bold tracking-widest text-[#0381fe] uppercase">
              System Settings
            </span>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-foreground flex items-center gap-3">
              <div className="p-2.5 rounded-[18px] bg-[#0381fe]/10 text-[#0381fe]">
                <Settings className="w-7 h-7" />
              </div>
              تنظیمات عمومی و سیستمی سامانه
            </h1>
            <p className="text-xs sm:text-sm text-muted-foreground max-w-2xl leading-relaxed">
              پیکربندی جامع درگاه‌های پرداخت، احراز هویت پیامکی و ربات‌ها، هوش مصنوعی و فضاهای ذخیره‌سازی ابری.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <Link href="/admin/settings/roles">
              <button
                type="button"
                className="px-5 py-3 rounded-[24px] bg-card hover:bg-muted border border-border/80 text-foreground text-xs font-bold shadow-xs transition flex items-center gap-2"
              >
                <ShieldCheck className="w-4 h-4 text-[#0381fe]" />
                <span>ماتریس دسترسی‌ها (RBAC)</span>
              </button>
            </Link>

            <button
              type="button"
              onClick={handleSave}
              disabled={saving}
              className="px-6 py-3 rounded-[24px] bg-[#0381fe] hover:bg-[#006bd1] disabled:opacity-50 text-white text-xs font-bold shadow-xs transition flex items-center gap-2"
            >
              <Save className="w-4 h-4" />
              <span>{saving ? "در حال ذخیره‌سازی..." : "ذخیره تغییرات"}</span>
            </button>
          </div>
        </div>
      </section>

      {/* Quick Access Matrix Links */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-6">
        {/* Roles RBAC Squircle Link */}
        <Link href="/admin/settings/roles" className="group">
          <div className="h-full rounded-[28px] bg-card border border-border/70 p-6 shadow-xs hover:shadow-md hover:border-[#0381fe]/60 transition duration-200 flex flex-col justify-between space-y-4">
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-3.5">
                <div className="p-3.5 rounded-[22px] bg-[#0381fe]/10 text-[#0381fe] shadow-xs">
                  <ShieldCheck className="w-6 h-6" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-base font-bold text-foreground group-hover:text-[#0381fe] transition">
                      ماتریس دسترسی نقش‌ها (RBAC)
                    </h3>
                    <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-primary/10 text-primary border border-primary/20">
                      امنیت
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
                    تنظیم گرانولار اختیارات نویسندگان و دسترسی به بخش‌های مختلف پنل.
                  </p>
                </div>
              </div>
            </div>
            <div className="pt-3 border-t border-border/40 flex items-center justify-between text-xs font-bold text-[#0381fe]">
              <span>مدیریت ماتریس دسترسی</span>
              <ChevronLeft className="w-4 h-4 transform group-hover:-translate-x-1 transition" />
            </div>
          </div>
        </Link>

        {/* AI Models Matrix Squircle Link */}
        <Link href="/admin/settings/models" className="group">
          <div className="h-full rounded-[28px] bg-card border border-border/70 p-6 shadow-xs hover:shadow-md hover:border-[#7122fa]/60 transition duration-200 flex flex-col justify-between space-y-4">
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-3.5">
                <div className="p-3.5 rounded-[22px] bg-[#7122fa]/10 text-[#7122fa] shadow-xs">
                  <SlidersHorizontal className="w-6 h-6" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-base font-bold text-foreground group-hover:text-[#7122fa] transition">
                      ماتریس مدل‌های هوش مصنوعی
                    </h3>
                  </div>
                  <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
                    پیکربندی ارائه‌دهندگان، مسیریابی تسک‌ها و توکن‌های OpenRouter و OpenAI.
                  </p>
                </div>
              </div>
            </div>
            <div className="pt-3 border-t border-border/40 flex items-center justify-between text-xs font-bold text-[#7122fa]">
              <span>مدیریت ارائه‌دهندگان و مدل‌ها</span>
              <ChevronLeft className="w-4 h-4 transform group-hover:-translate-x-1 transition" />
            </div>
          </div>
        </Link>

        {/* Backups & DR Squircle Link */}
        <Link href="/admin/settings/backups" className="group">
          <div className="h-full rounded-[28px] bg-card border border-border/70 p-6 shadow-xs hover:shadow-md hover:border-[#00c9a7]/60 transition duration-200 flex flex-col justify-between space-y-4">
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-3.5">
                <div className="p-3.5 rounded-[22px] bg-[#00c9a7]/10 text-[#00c9a7] shadow-xs">
                  <ShieldAlert className="w-6 h-6" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-base font-bold text-foreground group-hover:text-[#00c9a7] transition">
                      پشتیبان‌گیری و تاب‌آوری (DR)
                    </h3>
                    <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-[#00c9a7]/15 text-[#00c9a7] border border-[#00c9a7]/30">
                      RPO &lt; 60s
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
                    بازیابی نقطه در زمان (PITR)، آزمون‌های مهندسی آشوب و بررسی پیشرفته جداول.
                  </p>
                </div>
              </div>
            </div>
            <div className="pt-3 border-t border-border/40 flex items-center justify-between text-xs font-bold text-[#00c9a7]">
              <span>ورود به مرکز DR</span>
              <ChevronLeft className="w-4 h-4 transform group-hover:-translate-x-1 transition" />
            </div>
          </div>
        </Link>
      </section>

      {/* Main Settings Form Grid */}
      <div className="space-y-6">
        {/* Currency & AI Language Settings in One Row */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Currency & Base Settings */}
          <div className="rounded-[28px] bg-card border border-border/70 p-6 sm:p-8 shadow-xs flex flex-col justify-between space-y-6">
            <div className="space-y-6">
              <div className="flex items-center gap-3.5 pb-4 border-b border-border/40">
                <div className="p-3 rounded-[20px] bg-[#ffa100]/10 text-[#ffa100]">
                  <Coins className="w-6 h-6" />
                </div>
                <div>
                  <h2 className="text-lg font-bold text-foreground">تنظیمات واحد پول و مالی</h2>
                  <p className="text-xs text-muted-foreground">واحد پول پیش‌فرض برای نمایش قیمت‌ها در کل سامانه و فاکتورها</p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label
                  className={cn(
                    "flex items-center justify-between p-4 rounded-[20px] border cursor-pointer transition",
                    currency === "IRR"
                      ? "bg-[#0381fe]/5 border-[#0381fe] text-foreground font-bold shadow-xs"
                      : "bg-muted/30 border-border/60 hover:bg-muted/50 text-muted-foreground"
                  )}
                >
                  <div className="flex items-center gap-3">
                    <input
                      type="radio"
                      name="currency"
                      value="IRR"
                      checked={currency === "IRR"}
                      onChange={(e) => setCurrency(e.target.value)}
                      className="w-4 h-4 text-[#0381fe] focus:ring-[#0381fe]"
                    />
                    <span className="text-sm">ریال (IRR)</span>
                  </div>
                  <span className="text-xs font-normal opacity-70">پیش‌فرض سیستم</span>
                </label>

                <label
                  className={cn(
                    "flex items-center justify-between p-4 rounded-[20px] border cursor-pointer transition",
                    currency === "IRT"
                      ? "bg-[#0381fe]/5 border-[#0381fe] text-foreground font-bold shadow-xs"
                      : "bg-muted/30 border-border/60 hover:bg-muted/50 text-muted-foreground"
                  )}
                >
                  <div className="flex items-center gap-3">
                    <input
                      type="radio"
                      name="currency"
                      value="IRT"
                      checked={currency === "IRT"}
                      onChange={(e) => setCurrency(e.target.value)}
                      className="w-4 h-4 text-[#0381fe] focus:ring-[#0381fe]"
                    />
                    <span className="text-sm">تومان (IRT)</span>
                  </div>
                  <span className="text-xs font-normal opacity-70">نمایش ساده‌تر</span>
                </label>
              </div>
            </div>
          </div>

          {/* AI Agents Language Configuration */}
          <div className="rounded-[28px] bg-card border border-border/70 p-6 sm:p-8 shadow-xs flex flex-col justify-between space-y-6">
            <div className="space-y-6">
              <div className="flex items-center gap-3.5 pb-4 border-b border-border/40">
                <div className="p-3 rounded-[20px] bg-[#7122fa]/10 text-[#7122fa]">
                  <Bot className="w-6 h-6" />
                </div>
                <div>
                  <h2 className="text-lg font-bold text-foreground">زبان تولید خودکار محتوای هوش مصنوعی</h2>
                  <p className="text-xs text-muted-foreground">تعیین زبان پیش‌فرض خروجی برای کلیه ایجنت‌های هوش مصنوعی، پلنر و سئو</p>
                </div>
              </div>

              <div className="space-y-3">
                <Label className="text-xs font-bold text-foreground flex items-center gap-2">
                  <Globe className="w-4 h-4 text-[#7122fa]" />
                  <span>زبان خروجی ایجنت‌ها (AI Output Language)</span>
                </Label>
                <Popover open={langComboboxOpen} onOpenChange={setLangComboboxOpen}>
                  <PopoverTrigger asChild>
                    <button
                      type="button"
                      role="combobox"
                      aria-expanded={langComboboxOpen}
                      className="w-full flex items-center justify-between p-3.5 rounded-[20px] bg-muted/30 hover:bg-muted/50 border border-border/70 text-right text-xs font-medium transition"
                    >
                      {(() => {
                        const currentLang = getLanguageByCode(aiOutputLanguage);
                        return (
                          <div className="flex items-center gap-2.5">
                            <span className="text-lg">{currentLang.flag}</span>
                            <span className="font-bold text-foreground text-sm">{currentLang.nativeName}</span>
                            <span className="text-muted-foreground text-xs">({currentLang.name})</span>
                          </div>
                        );
                      })()}
                      <ChevronsUpDown className="w-4 h-4 text-muted-foreground opacity-60" />
                    </button>
                  </PopoverTrigger>
                  <PopoverContent className="w-[--radix-popover-trigger-width] p-0 rounded-[24px] shadow-lg border-border/80" align="start" dir="rtl">
                    <Command
                      filter={(value, search) => {
                        const lang = LANGUAGES.find((l) => l.code === value);
                        if (!lang) return 0;
                        const matchStr = `${lang.name} ${lang.nativeName} ${lang.code}`.toLowerCase();
                        return matchStr.includes(search.toLowerCase()) ? 1 : 0;
                      }}
                    >
                      <CommandInput placeholder="جستجوی زبان بر اساس نام یا کد..." className="h-10 text-xs text-right" />
                      <CommandList className="max-h-60 p-1">
                        <CommandEmpty className="p-4 text-xs text-center text-muted-foreground">زبانی با این مشخصات یافت نشد.</CommandEmpty>
                        <CommandGroup>
                          {LANGUAGES.map((lang) => (
                            <CommandItem
                              key={lang.code}
                              value={lang.code}
                              onSelect={(currentValue) => {
                                setAiOutputLanguage(currentValue || DEFAULT_AI_LANGUAGE);
                                setLangComboboxOpen(false);
                              }}
                              className="flex items-center justify-between cursor-pointer py-2.5 px-3 rounded-[16px]"
                            >
                              <div className="flex items-center gap-2.5">
                                <span className="text-base">{lang.flag}</span>
                                <span className="font-bold text-xs">{lang.nativeName}</span>
                                <span className="text-[11px] text-muted-foreground">({lang.name})</span>
                              </div>
                              <Check
                                className={cn(
                                  "w-4 h-4 text-[#7122fa]",
                                  aiOutputLanguage === lang.code ? "opacity-100" : "opacity-0"
                                )}
                              />
                            </CommandItem>
                          ))}
                        </CommandGroup>
                      </CommandList>
                    </Command>
                  </PopoverContent>
                </Popover>
              </div>
            </div>
          </div>
        </div>

        {/* ZarinPal Payment Gateway */}
        <div className="rounded-[28px] bg-card border border-border/70 p-6 sm:p-8 shadow-xs space-y-6">
          <div className="flex items-center gap-3.5 pb-4 border-b border-border/40">
            <div className="p-3 rounded-[20px] bg-[#00c9a7]/10 text-[#00c9a7]">
              <CreditCard className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-foreground">درگاه پرداخت زرین‌پال (ZarinPal)</h2>
              <p className="text-xs text-muted-foreground">پیکربندی مرچنت کد، تست اتصال و تسویه حساب‌های بانکی</p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="flex items-center justify-between p-4 bg-muted/30 rounded-[22px] border border-border/60">
              <div className="space-y-1">
                <span className="font-bold text-xs sm:text-sm text-foreground block">وضعیت درگاه پرداخت</span>
                <p className="text-[11px] text-muted-foreground">فعال‌سازی سراسری درگاه در فرآیند خرید دوره‌ها</p>
              </div>
              <div className="flex items-center gap-2.5">
                <Switch
                  checked={zarinpalActive}
                  onCheckedChange={setZarinpalActive}
                />
                <span className={cn("text-xs font-bold", zarinpalActive ? "text-[#00c9a7]" : "text-rose-500")}>
                  {zarinpalActive ? "فعال" : "غیرفعال"}
                </span>
              </div>
            </div>

            <div className="flex items-center justify-between p-4 bg-muted/30 rounded-[22px] border border-border/60">
              <div className="space-y-1">
                <span className="font-bold text-xs sm:text-sm text-foreground block">حالت تستی (سندباکس)</span>
                <p className="text-[11px] text-muted-foreground">شبیه‌سازی تراکنش‌ها بدون تبادل مالی واقعی</p>
              </div>
              <Switch
                checked={zarinpalSandbox}
                onCheckedChange={setZarinpalSandbox}
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label className="text-xs font-bold text-foreground">کد مرچنت زرین‌پال (Merchant ID)</Label>
            <div className="flex flex-col sm:flex-row gap-3 max-w-2xl">
              <input
                type="text"
                value={merchantId}
                onChange={(e) => setMerchantId(e.target.value)}
                placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"
                className="flex-1 p-3 rounded-[18px] bg-muted/30 border border-border/70 focus:border-[#0381fe] focus:ring-1 focus:ring-[#0381fe] font-mono text-xs outline-none transition"
              />
              <button
                type="button"
                onClick={handleCheckMerchantId}
                disabled={checking}
                className="px-5 py-3 rounded-[18px] bg-card hover:bg-muted border border-border/80 text-foreground text-xs font-bold shadow-xs transition shrink-0"
              >
                {checking ? "در حال بررسی..." : "تست مرچنت"}
              </button>
            </div>
          </div>
        </div>

        {/* Telegram & Bale OTP Services Row */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Telegram Bot */}
          <div className="rounded-[28px] bg-card border border-border/70 p-6 sm:p-8 shadow-xs flex flex-col justify-between space-y-6">
            <div className="space-y-6">
              <div className="flex items-center gap-3.5 pb-4 border-b border-border/40">
                <div className="p-3 rounded-[20px] bg-[#0381fe]/10 text-[#0381fe]">
                  <Send className="w-6 h-6" />
                </div>
                <div>
                  <h2 className="text-base sm:text-lg font-bold text-foreground">
                    ربات تلگرام ({telegramBotUsername ? `@${telegramBotUsername.replace(/^@/, "")}` : "Telegram Bot"})
                  </h2>
                  <p className="text-xs text-muted-foreground">ارسال خودکار کد ورود، اعلان‌ها و احراز هویت دوعاملی</p>
                </div>
              </div>

              <div className="flex items-center justify-between p-4 bg-muted/30 rounded-[22px] border border-border/60">
                <div className="space-y-1">
                  <span className="font-bold text-xs sm:text-sm text-foreground block">سرویس تلگرام OTP</span>
                  <p className="text-[11px] text-muted-foreground">ارسال کد تایید پیامکی از طریق ربات تلگرام</p>
                </div>
                <div className="flex items-center gap-2.5">
                  <Switch
                    checked={telegramOtpActive}
                    onCheckedChange={setTelegramOtpActive}
                  />
                  <span className={cn("text-xs font-bold", telegramOtpActive ? "text-[#00c9a7]" : "text-rose-500")}>
                    {telegramOtpActive ? "فعال" : "غیرفعال"}
                  </span>
                </div>
              </div>

              <div className="space-y-4">
                <div className="space-y-2">
                  <Label className="text-xs font-bold text-foreground">نام کاربری ربات (بدون @)</Label>
                  <input
                    type="text"
                    value={telegramBotUsername}
                    onChange={(e) => setTelegramBotUsername(e.target.value)}
                    className="w-full p-3 rounded-[18px] bg-muted/30 border border-border/70 focus:border-[#0381fe] focus:ring-1 focus:ring-[#0381fe] font-mono text-xs outline-none transition"
                    placeholder="jahatedubot"
                  />
                </div>

                <div className="space-y-2">
                  <Label className="text-xs font-bold text-foreground">توکن ربات تلگرام (Bot Token)</Label>
                  <input
                    type="text"
                    value={telegramBotToken}
                    onChange={(e) => setTelegramBotToken(e.target.value)}
                    className="w-full p-3 rounded-[18px] bg-muted/30 border border-border/70 focus:border-[#0381fe] focus:ring-1 focus:ring-[#0381fe] font-mono text-xs outline-none transition"
                    placeholder="123456789:ABCdefGHIjklMNOpqrsTUVwxyz"
                  />
                </div>

                <div className="space-y-2">
                  <Label className="text-xs font-bold text-foreground">پروکسی تلگرام (Telegram Proxy - اختیاری برای لوکال)</Label>
                  <input
                    type="text"
                    value={telegramProxy}
                    onChange={(e) => setTelegramProxy(e.target.value)}
                    className="w-full p-3 rounded-[18px] bg-muted/30 border border-border/70 focus:border-[#0381fe] focus:ring-1 focus:ring-[#0381fe] font-mono text-xs outline-none transition"
                    placeholder="http://127.0.0.1:10809 یا socks5://127.0.0.1:10808 (خالی = اتصال مستقیم)"
                  />
                  <p className="text-[11px] text-muted-foreground">
                    در محیط لوکال، در صورت نیاز به پراکسی جهت اتصال به تلگرام وارد کنید. در صورت خالی بودن یا تعریف نشدن متغیر مستقیماً متصل خواهد شد.
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Bale OTP */}
          <div className="rounded-[28px] bg-card border border-border/70 p-6 sm:p-8 shadow-xs flex flex-col justify-between space-y-6">
            <div className="space-y-6">
              <div className="flex items-center gap-3.5 pb-4 border-b border-border/40">
                <div className="p-3 rounded-[20px] bg-[#00c9a7]/10 text-[#00c9a7]">
                  <Send className="w-6 h-6" />
                </div>
                <div>
                  <h2 className="text-base sm:text-lg font-bold text-foreground">پیام‌رسان بله (Bale OTP)</h2>
                  <p className="text-xs text-muted-foreground">احراز هویت اقتصادی و ارسال آنی کدهای تایید در بله</p>
                </div>
              </div>

              <div className="flex items-center justify-between p-4 bg-muted/30 rounded-[22px] border border-border/60">
                <div className="space-y-1">
                  <span className="font-bold text-xs sm:text-sm text-foreground block">وب‌سرویس بله</span>
                  <p className="text-[11px] text-muted-foreground">استفاده از گیت‌وی پیام‌رسان بله برای لاگین</p>
                </div>
                <div className="flex items-center gap-2.5">
                  <Switch
                    checked={baleActive}
                    onCheckedChange={setBaleActive}
                  />
                  <span className={cn("text-xs font-bold", baleActive ? "text-[#00c9a7]" : "text-rose-500")}>
                    {baleActive ? "فعال" : "غیرفعال"}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label className="text-xs font-bold text-foreground">نام کاربری بله</Label>
                  <input
                    type="text"
                    value={baleUsername}
                    onChange={(e) => setBaleUsername(e.target.value)}
                    className="w-full p-3 rounded-[18px] bg-muted/30 border border-border/70 focus:border-[#0381fe] focus:ring-1 focus:ring-[#0381fe] font-mono text-xs outline-none transition"
                  />
                </div>

                <div className="space-y-2">
                  <Label className="text-xs font-bold text-foreground">رمز عبور بله</Label>
                  <input
                    type="password"
                    value={balePassword}
                    onChange={(e) => setBalePassword(e.target.value)}
                    className="w-full p-3 rounded-[18px] bg-muted/30 border border-border/70 focus:border-[#0381fe] focus:ring-1 focus:ring-[#0381fe] font-mono text-xs outline-none transition"
                  />
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* MeliPayamak SMS Gateway */}
        <div className="rounded-[28px] bg-card border border-border/70 p-6 sm:p-8 shadow-xs space-y-6">
          <div className="flex items-center gap-3.5 pb-4 border-b border-border/40">
            <div className="p-3 rounded-[20px] bg-[#ff647c]/10 text-[#ff647c]">
              <MessageSquare className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-foreground">سامانه پیامک ملی‌پیامک (MeliPayamak)</h2>
              <p className="text-xs text-muted-foreground">خط خدماتی، ارسال پترن‌های تایید شماره و نوتیفیکیشن‌های پیامکی</p>
            </div>
          </div>

          <div className="flex items-center justify-between p-4 bg-muted/30 rounded-[22px] border border-border/60 max-w-md">
            <div className="space-y-1">
              <span className="font-bold text-xs sm:text-sm text-foreground block">وضعیت وب‌سرویس ملی‌پیامک</span>
              <p className="text-[11px] text-muted-foreground">ارسال پیامک از خط خدماتی اختصاصی</p>
            </div>
            <div className="flex items-center gap-2.5">
              <Switch
                checked={melipayamakActive}
                onCheckedChange={setMelipayamakActive}
              />
              <span className={cn("text-xs font-bold", melipayamakActive ? "text-[#00c9a7]" : "text-rose-500")}>
                {melipayamakActive ? "فعال" : "غیرفعال"}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="space-y-2">
              <Label className="text-xs font-bold text-foreground">نام کاربری</Label>
              <input
                type="text"
                value={melipayamakUsername}
                onChange={(e) => setMelipayamakUsername(e.target.value)}
                className="w-full p-3 rounded-[18px] bg-muted/30 border border-border/70 focus:border-[#0381fe] focus:ring-1 focus:ring-[#0381fe] font-mono text-xs outline-none transition"
              />
            </div>

            <div className="space-y-2">
              <Label className="text-xs font-bold text-foreground">رمز عبور</Label>
              <input
                type="password"
                value={melipayamakPassword}
                onChange={(e) => setMelipayamakPassword(e.target.value)}
                className="w-full p-3 rounded-[18px] bg-muted/30 border border-border/70 focus:border-[#0381fe] focus:ring-1 focus:ring-[#0381fe] font-mono text-xs outline-none transition"
              />
            </div>

            <div className="space-y-2">
              <Label className="text-xs font-bold text-foreground">API Key (اختیاری)</Label>
              <input
                type="password"
                value={melipayamakApiKey}
                onChange={(e) => setMelipayamakApiKey(e.target.value)}
                className="w-full p-3 rounded-[18px] bg-muted/30 border border-border/70 focus:border-[#0381fe] focus:ring-1 focus:ring-[#0381fe] font-mono text-xs outline-none transition"
              />
            </div>

            <div className="space-y-2">
              <Label className="text-xs font-bold text-foreground">کد پترن احراز هویت</Label>
              <input
                type="text"
                value={melipayamakSmsPatternCode}
                onChange={(e) => setMelipayamakSmsPatternCode(e.target.value)}
                placeholder="مثال: 12345"
                className="w-full p-3 rounded-[18px] bg-muted/30 border border-border/70 focus:border-[#0381fe] focus:ring-1 focus:ring-[#0381fe] font-mono text-xs outline-none transition"
              />
            </div>
          </div>
        </div>

        {/* S3 Storage & Infrastructure */}
        <div className="rounded-[28px] bg-card border border-border/70 p-6 sm:p-8 shadow-xs space-y-6">
          <div className="flex items-center gap-3.5 pb-4 border-b border-border/40">
            <div className="p-3 rounded-[20px] bg-[#0381fe]/10 text-[#0381fe]">
              <Database className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-foreground">ذخیره‌سازی ابری S3 / MinIO و ردیس</h2>
              <p className="text-xs text-muted-foreground">فضای بارگذاری مدیا، استریم ویدیوها و آدرس پایگاه کش Redis</p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div className="space-y-2">
              <Label className="text-xs font-bold text-foreground">آدرس اندپوینت S3 (Endpoint)</Label>
              <input
                type="text"
                value={s3Endpoint}
                onChange={(e) => setS3Endpoint(e.target.value)}
                placeholder="https://s3.amazonaws.com"
                className="w-full p-3 rounded-[18px] bg-muted/30 border border-border/70 focus:border-[#0381fe] focus:ring-1 focus:ring-[#0381fe] font-mono text-xs outline-none transition"
              />
            </div>

            <div className="space-y-2">
              <Label className="text-xs font-bold text-foreground">نام باکت (Bucket Name)</Label>
              <input
                type="text"
                value={s3BucketName}
                onChange={(e) => setS3BucketName(e.target.value)}
                placeholder="jahat-media"
                className="w-full p-3 rounded-[18px] bg-muted/30 border border-border/70 focus:border-[#0381fe] focus:ring-1 focus:ring-[#0381fe] font-mono text-xs outline-none transition"
              />
            </div>

            <div className="space-y-2">
              <Label className="text-xs font-bold text-foreground">آدرس اتصال Redis URL</Label>
              <input
                type="text"
                value={redisUrl}
                onChange={(e) => setRedisUrl(e.target.value)}
                placeholder="redis://127.0.0.1:6379"
                className="w-full p-3 rounded-[18px] bg-muted/30 border border-border/70 focus:border-[#0381fe] focus:ring-1 focus:ring-[#0381fe] font-mono text-xs outline-none transition"
              />
            </div>

            <div className="space-y-2">
              <Label className="text-xs font-bold text-foreground">Access Key ID</Label>
              <input
                type="text"
                value={s3AccessKeyId}
                onChange={(e) => setS3AccessKeyId(e.target.value)}
                className="w-full p-3 rounded-[18px] bg-muted/30 border border-border/70 focus:border-[#0381fe] focus:ring-1 focus:ring-[#0381fe] font-mono text-xs outline-none transition"
              />
            </div>

            <div className="space-y-2">
              <Label className="text-xs font-bold text-foreground">Secret Access Key</Label>
              <input
                type="password"
                value={s3SecretAccessKey}
                onChange={(e) => setS3SecretAccessKey(e.target.value)}
                className="w-full p-3 rounded-[18px] bg-muted/30 border border-border/70 focus:border-[#0381fe] focus:ring-1 focus:ring-[#0381fe] font-mono text-xs outline-none transition"
              />
            </div>

            <div className="space-y-2">
              <Label className="text-xs font-bold text-foreground">منطقه ابری (Region)</Label>
              <input
                type="text"
                value={s3Region}
                onChange={(e) => setS3Region(e.target.value)}
                placeholder="us-east-1"
                className="w-full p-3 rounded-[18px] bg-muted/30 border border-border/70 focus:border-[#0381fe] focus:ring-1 focus:ring-[#0381fe] font-mono text-xs outline-none transition"
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
