"use client";

import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import {
  Settings,
  Coins,
  CreditCard,
  Save,
  Shield,
  ShieldCheck,
  MessageSquare,
  Send,
  Bot,
  Database,
  Cloud,
  Globe,
  Check,
  ChevronsUpDown,
  SlidersHorizontal,
  ArrowLeft,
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
} from "@/components/ui/popover";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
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
  const [telegramBotToken, setTelegramBotToken] = useState("8835311057:AAFcMmLgU6cZXvyrDxXPKXLEE2EsVQhzXTQ");
  const [telegramBotUsername, setTelegramBotUsername] = useState("jahatedubot");

  // Melipayamak OTP
  const [melipayamakActive, setMelipayamakActive] = useState(false);
  const [melipayamakUsername, setMelipayamakUsername] = useState("");
  const [melipayamakPassword, setMelipayamakPassword] = useState("");
  const [melipayamakApiKey, setMelipayamakApiKey] = useState("");
  const [melipayamakCallerNumber, setMelipayamakCallerNumber] = useState("");
  const [melipayamakSmsPatternCode, setMelipayamakSmsPatternCode] =
    useState("");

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
          setTelegramBotToken(data.telegramBotToken || "8835311057:AAFcMmLgU6cZXvyrDxXPKXLEE2EsVQhzXTQ");
          setTelegramBotUsername(data.telegramBotUsername || "jahatedubot");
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
      <div className="p-4 md:p-6">
        <div className="mb-8">
          <h1 className="text-3xl font-bold flex items-center gap-2">
            <Settings className="h-8 w-8 animate-spin" />
            تنظیمات
          </h1>
          <p className="text-muted-foreground">در حال بارگذاری اطلاعات تنظیمات...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="p-4 md:p-6 font-sans space-y-8 max-w-6xl mx-auto">
      {/* Header and Save Button */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 border-b pb-6">
        <div>
          <h1 className="text-3xl font-bold flex items-center gap-2">
            <Settings className="h-8 w-8 text-primary" />
            تنظیمات عمومی سامانه
          </h1>
          <p className="text-muted-foreground mt-1">
            مدیریت درگاه‌های پرداخت، پیامک، احراز هویت، هوش مصنوعی و فضاهای ذخیره‌سازی
          </p>
        </div>
        <Button
          onClick={handleSave}
          loading={saving}
          loadingText="در حال ذخیره‌سازی..."
          className="w-full md:w-auto"
        >
          <Save className="ml-2 h-4 w-4" />
          ذخیره تنظیمات
        </Button>
      </div>

      <div className="grid gap-6">
        {/* Currency Settings */}
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <Coins className="h-5 w-5 text-amber-500" />
              <CardTitle>تنظیمات واحد پول</CardTitle>
            </div>
            <CardDescription>
              واحد پول پیش‌فرض برای نمایش قیمت‌ها در کل سایت و پرداخت‌ها.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center space-x-2 rtl:space-x-reverse">
              <input
                type="radio"
                id="irr"
                name="currency"
                value="IRR"
                checked={currency === "IRR"}
                onChange={(e) => setCurrency(e.target.value)}
                className="text-primary focus:ring-primary"
              />
              <label htmlFor="irr" className="text-sm font-medium">
                ریال (IRR)
              </label>
            </div>
            <div className="flex items-center space-x-2 rtl:space-x-reverse">
              <input
                type="radio"
                id="irt"
                name="currency"
                value="IRT"
                checked={currency === "IRT"}
                onChange={(e) => setCurrency(e.target.value)}
                className="text-primary focus:ring-primary"
              />
              <label htmlFor="irt" className="text-sm font-medium">
                تومان (IRT)
              </label>
            </div>
          </CardContent>
        </Card>

        {/* AI Language & Model Management */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Bot className="h-5 w-5 text-purple-600" />
                <CardTitle>تنظیمات هوش مصنوعی و تولید خودکار محتوا</CardTitle>
              </div>
              <Link href="/admin/settings/models">
                <Button variant="outline" size="sm" className="gap-1.5 text-xs">
                  <SlidersHorizontal className="w-3.5 h-3.5" />
                  مدیریت ارائه‌دهندگان و ماتریس مدل‌ها
                </Button>
              </Link>
            </div>
            <CardDescription>
              پیکربندی زبان خروجی ایجنت‌های هوش مصنوعی (پلنر، تولید محتوا، سئو و ویزوال) و دسترسی به ماتریس هوشمند مدل‌ها.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* AI Output Language Selection */}
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <Globe className="h-4 w-4 text-purple-500" />
                <label className="block text-sm font-medium">
                  زبان خروجی سیستم خودکارسازی و ایجنت‌های هوش مصنوعی (AI Agents Language)
                </label>
              </div>
              <p className="text-xs text-muted-foreground">
                تمام ایجنت‌های هوش مصنوعی (پلنر هفته، تولید مقاله، ساختار، سئو و پرامپت‌ها) خروجی خود را طبق این زبان تولید خواهند کرد.
              </p>
              <div className="max-w-lg">
                <Popover open={langComboboxOpen} onOpenChange={setLangComboboxOpen}>
                  <PopoverTrigger asChild>
                    <Button
                      variant="outline"
                      role="combobox"
                      aria-expanded={langComboboxOpen}
                      className="w-full justify-between bg-background font-normal"
                    >
                      {(() => {
                        const currentLang = getLanguageByCode(aiOutputLanguage);
                        return (
                          <span className="flex items-center gap-2 text-sm">
                            <span className="text-base">{currentLang.flag}</span>
                            <span className="font-medium">{currentLang.nativeName}</span>
                            <span className="text-muted-foreground text-xs">({currentLang.name})</span>
                          </span>
                        );
                      })()}
                      <ChevronsUpDown className="mr-2 h-4 w-4 shrink-0 opacity-50" />
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-[--radix-popover-trigger-width] p-0" align="start">
                    <Command
                      filter={(value, search) => {
                        const lang = LANGUAGES.find((l) => l.code === value);
                        if (!lang) return 0;
                        const matchStr = `${lang.name} ${lang.nativeName} ${lang.code}`.toLowerCase();
                        return matchStr.includes(search.toLowerCase()) ? 1 : 0;
                      }}
                    >
                      <CommandInput placeholder="جستجوی زبان بر اساس نام یا کد..." className="h-9" />
                      <CommandList className="max-h-60">
                        <CommandEmpty>زبانی با این مشخصات یافت نشد.</CommandEmpty>
                        <CommandGroup>
                          {LANGUAGES.map((lang) => (
                            <CommandItem
                              key={lang.code}
                              value={lang.code}
                              onSelect={(currentValue) => {
                                setAiOutputLanguage(currentValue || DEFAULT_AI_LANGUAGE);
                                setLangComboboxOpen(false);
                              }}
                              className="flex items-center justify-between cursor-pointer py-2"
                            >
                              <div className="flex items-center gap-2">
                                <span className="text-base">{lang.flag}</span>
                                <span className="font-medium text-sm">{lang.nativeName}</span>
                                <span className="text-xs text-muted-foreground">({lang.name})</span>
                              </div>
                              <Check
                                className={cn(
                                  "h-4 w-4 text-purple-600",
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
          </CardContent>
        </Card>

        {/* S3 Storage Settings */}
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <Database className="h-5 w-5 text-blue-600" />
              <CardTitle>تنظیمات ذخیره‌سازی ابری S3 / MinIO</CardTitle>
            </div>
            <CardDescription>
              مشخصات اتصال به فضای ذخیره‌سازی ابری برای آپلود تصاویر و فایل‌های رسانه.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <label className="block text-sm font-medium">
                  آدرس اندپوینت S3 (Endpoint)
                </label>
                <input
                  type="text"
                  value={s3Endpoint}
                  onChange={(e) => setS3Endpoint(e.target.value)}
                  placeholder="https://s3.amazonaws.com یا https://minio.jahat.ir"
                  className="w-full p-2 border rounded-md bg-background font-mono text-sm"
                />
              </div>

              <div className="space-y-2">
                <label className="block text-sm font-medium">
                  نام باکت (Bucket Name)
                </label>
                <input
                  type="text"
                  value={s3BucketName}
                  onChange={(e) => setS3BucketName(e.target.value)}
                  placeholder="jahat-media"
                  className="w-full p-2 border rounded-md bg-background font-mono text-sm"
                />
              </div>

              <div className="space-y-2">
                <label className="block text-sm font-medium">
                  Access Key ID
                </label>
                <input
                  type="text"
                  value={s3AccessKeyId}
                  onChange={(e) => setS3AccessKeyId(e.target.value)}
                  className="w-full p-2 border rounded-md bg-background font-mono text-sm"
                />
              </div>

              <div className="space-y-2">
                <label className="block text-sm font-medium">
                  Secret Access Key
                </label>
                <input
                  type="password"
                  value={s3SecretAccessKey}
                  onChange={(e) => setS3SecretAccessKey(e.target.value)}
                  className="w-full p-2 border rounded-md bg-background font-mono text-sm"
                />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* ZarinPal Gateway Settings */}
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <CreditCard className="h-5 w-5 text-[#219ebc]" />
              <CardTitle>درگاه پرداخت زرین‌پال (ZarinPal)</CardTitle>
            </div>
            <CardDescription>
              تنظیمات درگاه بانکی برای تسویه حساب و خرید دوره‌ها توسط کاربران.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="flex items-center justify-between p-4 bg-muted/40 rounded-xl border">
                <div className="space-y-0.5">
                  <Label htmlFor="gateway-status" className="font-bold text-xs sm:text-sm">
                    وضعیت درگاه پرداخت
                  </Label>
                  <p className="text-xs text-muted-foreground">
                    فعال یا غیرفعال‌سازی سراسری درگاه در سایت
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Switch
                    id="gateway-status"
                    checked={zarinpalActive}
                    onCheckedChange={setZarinpalActive}
                  />
                  <span className={`text-xs font-bold ${zarinpalActive ? "text-emerald-600" : "text-rose-500"}`}>
                    {zarinpalActive ? "فعال" : "غیرفعال"}
                  </span>
                </div>
              </div>

              <div className="flex items-center justify-between p-4 bg-muted/40 rounded-xl border">
                <div className="space-y-0.5">
                  <Label htmlFor="sandbox-status" className="font-bold text-xs sm:text-sm">
                    حالت تستی (سندباکس)
                  </Label>
                  <p className="text-xs text-muted-foreground">
                    استفاده از محیط آزمایشی زرین‌پال
                  </p>
                </div>
                <Switch
                  id="sandbox-status"
                  checked={zarinpalSandbox}
                  onCheckedChange={setZarinpalSandbox}
                />
              </div>
            </div>

            <div className="space-y-2">
              <label className="block text-sm font-medium">کد مرچنت زرین‌پال (Merchant ID)</label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={merchantId}
                  onChange={(e) => setMerchantId(e.target.value)}
                  placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"
                  className="w-full max-w-lg p-2 border rounded-md bg-background font-mono text-sm"
                />
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleCheckMerchantId}
                  disabled={checking}
                >
                  {checking ? "در حال بررسی..." : "تست مرچنت"}
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Messengers & Bots: Telegram & Bale in one row */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Telegram Bot Settings */}
          <Card className="flex flex-col justify-between">
            <div>
              <CardHeader>
                <div className="flex items-center gap-2">
                  <Send className="h-5 w-5 text-sky-500" />
                  <CardTitle>ربات رسمی تلگرام جهت ({telegramBotUsername ? `@${telegramBotUsername.replace(/^@/, "")}` : "Telegram Bot"})</CardTitle>
                </div>
                <CardDescription>
                  مدیریت اتصال ربات تلگرام، ارسال کدهای ورود، اعلانات، خدمات هوشمند و ارتباط با کاربران.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="flex items-center justify-between p-4 bg-muted/40 rounded-xl border">
                  <div className="space-y-0.5">
                    <Label htmlFor="tg-status" className="font-bold text-xs sm:text-sm">
                      وضعیت ربات تلگرام
                    </Label>
                    <p className="text-xs text-muted-foreground">
                      ارسال خودکار کد ورود و اعلانات به کاربران
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Switch
                      id="tg-status"
                      checked={telegramOtpActive}
                      onCheckedChange={setTelegramOtpActive}
                    />
                    <span className={`text-xs font-bold ${telegramOtpActive ? "text-emerald-600" : "text-rose-500"}`}>
                      {telegramOtpActive ? "فعال" : "غیرفعال"}
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <label className="block text-sm font-medium">نام کاربری ربات (بدون @)</label>
                    <input
                      type="text"
                      value={telegramBotUsername}
                      onChange={(e) => setTelegramBotUsername(e.target.value)}
                      className="w-full p-2 border rounded-md bg-background font-mono text-sm"
                      placeholder="jahatedubot"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="block text-sm font-medium">توکن ربات تلگرام (Bot Token)</label>
                    <input
                      type="text"
                      value={telegramBotToken}
                      onChange={(e) => setTelegramBotToken(e.target.value)}
                      className="w-full p-2 border rounded-md bg-background font-mono text-sm"
                      placeholder="8835311057:AAFcMmLgU6cZXvyrDxXPKXLEE2EsVQhzXTQ"
                    />
                  </div>
                </div>
              </CardContent>
            </div>
          </Card>

          {/* Bale OTP Settings */}
          <Card className="flex flex-col justify-between">
            <div>
              <CardHeader>
                <div className="flex items-center gap-2">
                  <Send className="h-5 w-5 text-emerald-600" />
                  <CardTitle>سامانه احراز هویت پیام‌رسان بله (Bale OTP)</CardTitle>
                </div>
                <CardDescription>
                  ارسال کد ورود و ثبت‌نام از طریق پیام‌رسان بله با هزینه اقتصادی‌تر و تحویل سریع‌تر.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="flex items-center justify-between p-4 bg-muted/40 rounded-xl border">
                  <div className="space-y-0.5">
                    <Label htmlFor="bale-status" className="font-bold text-xs sm:text-sm">
                      وضعیت وب‌سرویس بله
                    </Label>
                    <p className="text-xs text-muted-foreground">
                      ارسال پیامک و کدهای احراز هویت از طریق بله
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Switch
                      id="bale-status"
                      checked={baleActive}
                      onCheckedChange={setBaleActive}
                    />
                    <span className={`text-xs font-bold ${baleActive ? "text-emerald-600" : "text-rose-500"}`}>
                      {baleActive ? "فعال" : "غیرفعال"}
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <label className="block text-sm font-medium">نام کاربری وب‌سرویس بله</label>
                    <input
                      type="text"
                      value={baleUsername}
                      onChange={(e) => setBaleUsername(e.target.value)}
                      className="w-full p-2 border rounded-md bg-background font-mono text-sm"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="block text-sm font-medium">رمز عبور وب‌سرویس بله</label>
                    <input
                      type="password"
                      value={balePassword}
                      onChange={(e) => setBalePassword(e.target.value)}
                      className="w-full p-2 border rounded-md bg-background font-mono text-sm"
                    />
                  </div>
                </div>
              </CardContent>
            </div>
          </Card>
        </div>

        {/* MeliPayamak SMS Settings */}
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <MessageSquare className="h-5 w-5 text-primary" />
              <CardTitle>سامانه پیامک ملی‌پیامک (MeliPayamak)</CardTitle>
            </div>
            <CardDescription>
              ارسال پیامک‌های خدماتی و اعتبارسنجی OTP از طریق خط خدماتی ملی‌پیامک.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="flex items-center justify-between p-4 bg-muted/40 rounded-xl border max-w-lg">
              <div className="space-y-0.5">
                <Label htmlFor="meli-status" className="font-bold text-xs sm:text-sm">
                  وضعیت وب‌سرویس ملی‌پیامک
                </Label>
                <p className="text-xs text-muted-foreground">
                  استفاده به عنوان ارائه‌دهنده پیامک OTP
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Switch
                  id="meli-status"
                  checked={melipayamakActive}
                  onCheckedChange={setMelipayamakActive}
                />
                <span className={`text-xs font-bold ${melipayamakActive ? "text-emerald-600" : "text-rose-500"}`}>
                  {melipayamakActive ? "فعال" : "غیرفعال"}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <label className="block text-sm font-medium">نام کاربری ملی‌پیامک</label>
                <input
                  type="text"
                  value={melipayamakUsername}
                  onChange={(e) => setMelipayamakUsername(e.target.value)}
                  className="w-full p-2 border rounded-md bg-background font-mono text-sm"
                />
              </div>
              <div className="space-y-2">
                <label className="block text-sm font-medium">رمز عبور ملی‌پیامک</label>
                <input
                  type="password"
                  value={melipayamakPassword}
                  onChange={(e) => setMelipayamakPassword(e.target.value)}
                  className="w-full p-2 border rounded-md bg-background font-mono text-sm"
                />
              </div>
              <div className="space-y-2">
                <label className="block text-sm font-medium">API Key ملی‌پیامک (اختیاری)</label>
                <input
                  type="password"
                  value={melipayamakApiKey}
                  onChange={(e) => setMelipayamakApiKey(e.target.value)}
                  className="w-full p-2 border rounded-md bg-background font-mono text-sm"
                />
              </div>
              <div className="space-y-2">
                <label className="block text-sm font-medium">کد الگوی پیامک احراز هویت (Pattern Code)</label>
                <input
                  type="text"
                  value={melipayamakSmsPatternCode}
                  onChange={(e) => setMelipayamakSmsPatternCode(e.target.value)}
                  placeholder="مثلاً: 12345"
                  className="w-full p-2 border rounded-md bg-background font-mono text-sm"
                />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Roles and Permissions Matrix Link */}
        <Card className="relative overflow-hidden border-primary/20 bg-gradient-to-l from-primary/5 via-card to-card">
          <CardHeader>
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-primary/10 text-primary ring-1 ring-primary/20">
                  <ShieldCheck className="h-6 w-6" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <CardTitle className="text-base sm:text-lg font-bold">ماتریس دسترسی نقش‌های نویسندگان (RBAC)</CardTitle>
                    <Badge variant="secondary" className="text-[10px] px-1.5 py-0.5">صفحه اختصاصی</Badge>
                  </div>
                  <CardDescription className="mt-1 text-xs sm:text-sm">
                    پیکربندی پیشرفته و گرانولار سطوح دسترسی نویسندگان، سوپر نویسندگان و اختیارات بخش‌های مختلف پنل.
                  </CardDescription>
                </div>
              </div>
              <Link href="/admin/settings/roles" className="shrink-0">
                <Button variant="default" className="gap-2 font-semibold shadow-sm w-full sm:w-auto text-xs">
                  مدیریت ماتریس دسترسی‌ها
                  <ArrowLeft className="h-4 w-4" />
                </Button>
              </Link>
            </div>
          </CardHeader>
        </Card>
      </div>
    </div>
  );
}
