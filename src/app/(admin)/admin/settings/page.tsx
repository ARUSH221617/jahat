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
import { toast } from "sonner";
import {
  Settings,
  Coins,
  CreditCard,
  Save,
  Shield,
  MessageSquare,
  Send,
  Bot,
  Database,
  Cloud,
} from "lucide-react";

const PERMISSION_LABELS: Record<string, string> = {
  "blog.create": "Create Blog Posts",
  "blog.edit": "Edit Blog Posts",
  "blog.delete": "Delete Blog Posts",
  "blog.needsApproval": "Needs Approval",
  "blog.approveActions": "Approve Writer Actions",
  "media.access": "Access Media Library",
  "courses.access": "Manage Courses",
  "books.access": "Manage Books",
  "podcasts.access": "Manage Podcasts",
  "products.access": "Manage Products",
  "coupons.access": "Manage Coupons",
  "transactions.access": "View Transactions",
  "users.access": "Manage Users",
  "notifications.access": "Manage Notifications",
  "contacts.access": "View Contact Submissions",
  "testimonials.access": "Manage Testimonials",
  "settings.access": "Access Admin Settings",
};

const EDITABLE_ROLES = ["SUPER_WRITER", "WRITER"];

type PermissionMap = Record<string, Record<string, boolean>>;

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

  // Melipayamak OTP
  const [melipayamakActive, setMelipayamakActive] = useState(false);
  const [melipayamakUsername, setMelipayamakUsername] = useState("");
  const [melipayamakPassword, setMelipayamakPassword] = useState("");
  const [melipayamakApiKey, setMelipayamakApiKey] = useState("");
  const [melipayamakCallerNumber, setMelipayamakCallerNumber] = useState("");
  const [melipayamakSmsPatternCode, setMelipayamakSmsPatternCode] =
    useState("");

  // OpenRouter
  const [openrouterApiKey, setOpenrouterApiKey] = useState("");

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

  const [permissions, setPermissions] = useState<PermissionMap>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [checking, setChecking] = useState(false);
  const [savingPerms, setSavingPerms] = useState(false);

  useEffect(() => {
    const fetchAll = async () => {
      try {
        const [settingsRes, permsRes] = await Promise.all([
          fetch("/api/settings"),
          fetch("/api/admin/permissions"),
        ]);

        if (settingsRes.ok) {
          const data = await settingsRes.json();
          if (data.currency) setCurrency(data.currency);
          if (data.zarinpalMerchantId) setMerchantId(data.zarinpalMerchantId);
          if (data.zarinpalActive !== undefined)
            setZarinpalActive(data.zarinpalActive !== "false");
          if (data.zarinpalSandbox !== undefined)
            setZarinpalSandbox(data.zarinpalSandbox === "true");

          if (data.baleOtpActive !== undefined)
            setBaleActive(data.baleOtpActive === "true");
          if (data.baleGatewayUsername)
            setBaleUsername(data.baleGatewayUsername);
          if (data.baleGatewayPassword)
            setBalePassword(data.baleGatewayPassword);

          if (data.melipayamakOtpActive !== undefined)
            setMelipayamakActive(data.melipayamakOtpActive === "true");
          if (data.melipayamakUsername)
            setMelipayamakUsername(data.melipayamakUsername);
          if (data.melipayamakPassword)
            setMelipayamakPassword(data.melipayamakPassword);
          if (data.melipayamakApiKey)
            setMelipayamakApiKey(data.melipayamakApiKey);
          if (data.melipayamakCallerNumber)
            setMelipayamakCallerNumber(data.melipayamakCallerNumber);
          if (data.melipayamakSmsPatternCode)
            setMelipayamakSmsPatternCode(data.melipayamakSmsPatternCode);

          if (data.OPENROUTER_API_KEY) setOpenrouterApiKey(data.OPENROUTER_API_KEY);
          if (data.BLOB_STORE_ID) setBlobStoreId(data.BLOB_STORE_ID);
          if (data.BLOB_READ_WRITE_TOKEN) setBlobReadWriteToken(data.BLOB_READ_WRITE_TOKEN);
          if (data.S3_ENDPOINT) setS3Endpoint(data.S3_ENDPOINT);
          if (data.S3_ACCESS_KEY_ID) setS3AccessKeyId(data.S3_ACCESS_KEY_ID);
          if (data.S3_SECRET_ACCESS_KEY) setS3SecretAccessKey(data.S3_SECRET_ACCESS_KEY);
          if (data.S3_BUCKET_NAME) setS3BucketName(data.S3_BUCKET_NAME);
          if (data.S3_REGION) setS3Region(data.S3_REGION);
          if (data.S3_FORCE_PATH_STYLE !== undefined)
            setS3ForcePathStyle(data.S3_FORCE_PATH_STYLE !== "false");
          if (data.REDIS_URL) setRedisUrl(data.REDIS_URL);
        }

        if (permsRes.ok) {
          const data = await permsRes.json();
          setPermissions(data.permissions || {});
        }
      } catch (error) {
        console.error("Error loading settings:", error);
        toast.error("An error occurred while loading settings");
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
            zarinpalMerchantId: merchantId,
            zarinpalActive: String(zarinpalActive),
            zarinpalSandbox: String(zarinpalSandbox),

            baleOtpActive: String(baleActive),
            baleGatewayUsername: baleUsername,
            baleGatewayPassword: balePassword,

            melipayamakOtpActive: String(melipayamakActive),
            melipayamakUsername,
            melipayamakPassword,
            melipayamakApiKey,
            melipayamakCallerNumber,
            melipayamakSmsPatternCode,

            OPENROUTER_API_KEY: openrouterApiKey,
            BLOB_STORE_ID: blobStoreId,
            BLOB_READ_WRITE_TOKEN: blobReadWriteToken,
            S3_ENDPOINT: s3Endpoint,
            S3_ACCESS_KEY_ID: s3AccessKeyId,
            S3_SECRET_ACCESS_KEY: s3SecretAccessKey,
            S3_BUCKET_NAME: s3BucketName,
            S3_REGION: s3Region,
            S3_FORCE_PATH_STYLE: String(s3ForcePathStyle),
            REDIS_URL: redisUrl,
          },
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

  const handleSavePermissions = async () => {
    setSavingPerms(true);
    try {
      const response = await fetch("/api/admin/permissions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ permissions }),
      });

      if (response.ok) {
        toast.success("Permissions saved successfully");
      } else {
        toast.error("Failed to save permissions");
      }
    } catch (error) {
      console.error("Error saving permissions:", error);
      toast.error("An error occurred while saving permissions");
    } finally {
      setSavingPerms(false);
    }
  };

  const togglePermission = (role: string, perm: string) => {
    setPermissions((prev) => ({
      ...prev,
      [role]: {
        ...prev[role],
        [perm]: !prev[role]?.[perm],
      },
    }));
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
            Settings
          </h1>
          <p className="text-gray-600">Loading settings...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="p-4 md:p-6 font-sans">
      {/* Header and Save Button */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 mb-8 border-b pb-6">
        <div>
          <h1 className="text-3xl font-bold flex items-center gap-2">
            <Settings className="h-8 w-8 text-[#004e75]" />
            Global Settings
          </h1>
          <p className="text-gray-600">
            Configure global settings for your Jahat platform
          </p>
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

      <div className="grid gap-6">
        {/* Currency Settings */}
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <Coins className="h-5 w-5 text-[#004e75]" />
              <CardTitle>Currency Display</CardTitle>
            </div>
            <CardDescription>
              Choose how prices are displayed throughout the platform.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              <label className="block text-sm font-medium text-slate-700 dark:text-gray-300">
                Display Currency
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
                Note: Course prices in the database are stored in Rials (IRR).
                If set to Toman (IRT), values will be divided by 10 for display
                purposes.
              </p>
            </div>
          </CardContent>
        </Card>

        {/* AI & OpenRouter Credentials */}
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <Bot className="h-5 w-5 text-purple-600" />
              <CardTitle>AI & OpenRouter Settings</CardTitle>
            </div>
            <CardDescription>
              Configure API keys for AI assistants and OpenRouter model integrations. If left blank, system environment variables will be used as a fallback.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <label className="block text-sm font-medium text-slate-700 dark:text-gray-300">
                OpenRouter API Key
              </label>
              <input
                type="password"
                value={openrouterApiKey}
                onChange={(e) => setOpenrouterApiKey(e.target.value)}
                placeholder="sk-or-v1-..."
                className="w-full max-w-lg p-2 border border-gray-300 rounded-md bg-background focus:ring-2 focus:ring-blue-500 focus:border-blue-500 font-mono text-sm"
              />
            </div>
          </CardContent>
        </Card>

        {/* Blob Storage Settings */}
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <Cloud className="h-5 w-5 text-cyan-600" />
              <CardTitle>Vercel Blob Storage Credentials</CardTitle>
            </div>
            <CardDescription>
              Configure credentials for Vercel Blob store. If left blank, environment variables will be used.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <label className="block text-sm font-medium text-slate-700 dark:text-gray-300">
                  Blob Store ID (BLOB_STORE_ID)
                </label>
                <input
                  type="text"
                  value={blobStoreId}
                  onChange={(e) => setBlobStoreId(e.target.value)}
                  placeholder="e.g. store_..."
                  className="w-full p-2 border border-gray-300 rounded-md bg-background focus:ring-2 focus:ring-blue-500 focus:border-blue-500 font-mono text-sm"
                />
              </div>

              <div className="space-y-2">
                <label className="block text-sm font-medium text-slate-700 dark:text-gray-300">
                  Blob Read-Write Token (BLOB_READ_WRITE_TOKEN)
                </label>
                <input
                  type="password"
                  value={blobReadWriteToken}
                  onChange={(e) => setBlobReadWriteToken(e.target.value)}
                  placeholder="vercel_blob_rw_..."
                  className="w-full p-2 border border-gray-300 rounded-md bg-background focus:ring-2 focus:ring-blue-500 focus:border-blue-500 font-mono text-sm"
                />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* S3 Storage Settings */}
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <Database className="h-5 w-5 text-blue-600" />
              <CardTitle>S3 Storage Credentials</CardTitle>
            </div>
            <CardDescription>
              Configure S3 or MinIO object storage parameters for media upload and storage. If left blank, environment variables will be used.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <label className="block text-sm font-medium text-slate-700 dark:text-gray-300">
                  S3 Endpoint
                </label>
                <input
                  type="text"
                  value={s3Endpoint}
                  onChange={(e) => setS3Endpoint(e.target.value)}
                  placeholder="https://s3.amazonaws.com or https://minio.example.com"
                  className="w-full p-2 border border-gray-300 rounded-md bg-background focus:ring-2 focus:ring-blue-500 focus:border-blue-500 font-mono text-sm"
                />
              </div>

              <div className="space-y-2">
                <label className="block text-sm font-medium text-slate-700 dark:text-gray-300">
                  Bucket Name
                </label>
                <input
                  type="text"
                  value={s3BucketName}
                  onChange={(e) => setS3BucketName(e.target.value)}
                  placeholder="my-bucket-name"
                  className="w-full p-2 border border-gray-300 rounded-md bg-background focus:ring-2 focus:ring-blue-500 focus:border-blue-500 font-mono text-sm"
                />
              </div>

              <div className="space-y-2">
                <label className="block text-sm font-medium text-slate-700 dark:text-gray-300">
                  Access Key ID
                </label>
                <input
                  type="text"
                  value={s3AccessKeyId}
                  onChange={(e) => setS3AccessKeyId(e.target.value)}
                  placeholder="Access Key ID"
                  className="w-full p-2 border border-gray-300 rounded-md bg-background focus:ring-2 focus:ring-blue-500 focus:border-blue-500 font-mono text-sm"
                />
              </div>

              <div className="space-y-2">
                <label className="block text-sm font-medium text-slate-700 dark:text-gray-300">
                  Secret Access Key
                </label>
                <input
                  type="password"
                  value={s3SecretAccessKey}
                  onChange={(e) => setS3SecretAccessKey(e.target.value)}
                  placeholder="Secret Access Key"
                  className="w-full p-2 border border-gray-300 rounded-md bg-background focus:ring-2 focus:ring-blue-500 focus:border-blue-500 font-mono text-sm"
                />
              </div>

              <div className="space-y-2">
                <label className="block text-sm font-medium text-slate-700 dark:text-gray-300">
                  Region
                </label>
                <input
                  type="text"
                  value={s3Region}
                  onChange={(e) => setS3Region(e.target.value)}
                  placeholder="us-east-1"
                  className="w-full p-2 border border-gray-300 rounded-md bg-background focus:ring-2 focus:ring-blue-500 focus:border-blue-500 font-mono text-sm"
                />
              </div>

              <div className="flex items-center justify-between p-4 bg-slate-50 rounded-2xl border border-slate-100/50">
                <div className="space-y-0.5">
                  <Label htmlFor="s3-path-style" className="font-bold text-slate-800 text-xs sm:text-sm">
                    Force Path Style
                  </Label>
                  <p className="text-[10px] sm:text-xs text-slate-500 font-medium">
                    Required for MinIO / S3 compatible storage endpoints.
                  </p>
                </div>
                <Switch
                  id="s3-path-style"
                  checked={s3ForcePathStyle}
                  onCheckedChange={setS3ForcePathStyle}
                />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Redis Settings */}
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <Database className="h-5 w-5 text-red-600" />
              <CardTitle>Redis Connection Settings</CardTitle>
            </div>
            <CardDescription>
              Configure connection URL for Redis database caching and queues.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <label className="block text-sm font-medium text-slate-700 dark:text-gray-300">
                Redis URL (REDIS_URL)
              </label>
              <input
                type="password"
                value={redisUrl}
                onChange={(e) => setRedisUrl(e.target.value)}
                placeholder="redis://:password@localhost:6379"
                className="w-full max-w-lg p-2 border border-gray-300 rounded-md bg-background focus:ring-2 focus:ring-blue-500 focus:border-blue-500 font-mono text-sm"
              />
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
              Configure the ZarinPal payment gateway credentials for processing
              student course orders.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            {/* Status Toggle & Sandbox Toggle */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Active Toggle */}
              <div className="flex items-center justify-between p-4 bg-slate-50 rounded-2xl border border-slate-100/50">
                <div className="space-y-0.5">
                  <Label
                    htmlFor="gateway-status"
                    className="font-bold text-slate-800 text-xs sm:text-sm"
                  >
                    Payment Gateway Status
                  </Label>
                  <p className="text-[10px] sm:text-xs text-slate-500 font-medium">
                    Toggle to enable or disable the ZarinPal payment gateway
                    globally.
                  </p>
                </div>
                <div className="flex items-center space-x-2">
                  <Switch
                    id="gateway-status"
                    checked={zarinpalActive}
                    onCheckedChange={setZarinpalActive}
                  />
                  <span
                    className={`text-xs font-bold ${zarinpalActive ? "text-green-600" : "text-red-500"}`}
                  >
                    {zarinpalActive ? "Active" : "Inactive"}
                  </span>
                </div>
              </div>

              {/* Sandbox Toggle */}
              <div className="flex items-center justify-between p-4 bg-slate-50 rounded-2xl border border-slate-100/50">
                <div className="space-y-0.5">
                  <Label
                    htmlFor="sandbox-status"
                    className="font-bold text-slate-800 text-xs sm:text-sm"
                  >
                    Sandbox Testing Mode
                  </Label>
                  <p className="text-[10px] sm:text-xs text-slate-500 font-medium">
                    Toggle sandbox test environments (using sandbox.zarinpal.com
                    endpoints).
                  </p>
                </div>
                <div className="flex items-center space-x-2">
                  <Switch
                    id="sandbox-status"
                    checked={zarinpalSandbox}
                    onCheckedChange={setZarinpalSandbox}
                  />
                  <span
                    className={`text-xs font-bold ${zarinpalSandbox ? "text-amber-500" : "text-slate-500"}`}
                  >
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
                Enter your 36-character ZarinPal Merchant ID. Leave empty or set
                to an invalid length to bypass with simulated mock transactions
                for local testing.
              </p>
            </div>
          </CardContent>
        </Card>

        {/* Bale OTP Gateway Settings */}
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <Send className="h-5 w-5 text-emerald-600" />
              <CardTitle>Bale OTP Service Settings</CardTitle>
            </div>
            <CardDescription>
              Configure the Bale messenger gateway for delivering verification
              OTP codes.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="flex items-center justify-between p-4 bg-slate-50 rounded-2xl border border-slate-100/50">
              <div className="space-y-0.5">
                <Label
                  htmlFor="bale-status"
                  className="font-bold text-slate-800 text-xs sm:text-sm"
                >
                  Bale Service Status
                </Label>
                <p className="text-[10px] sm:text-xs text-slate-500 font-medium">
                  Enable or disable OTP delivery via Bale.
                </p>
              </div>
              <div className="flex items-center space-x-2">
                <Switch
                  id="bale-status"
                  checked={baleActive}
                  onCheckedChange={setBaleActive}
                />
                <span
                  className={`text-xs font-bold ${baleActive ? "text-green-600" : "text-red-500"}`}
                >
                  {baleActive ? "Active" : "Inactive"}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <label className="block text-sm font-medium text-slate-700 dark:text-gray-300">
                  Username (Client ID)
                </label>
                <input
                  type="text"
                  value={baleUsername}
                  onChange={(e) => setBaleUsername(e.target.value)}
                  placeholder="Enter Bale gateway username"
                  className="w-full p-2 border border-gray-300 rounded-md bg-background focus:ring-2 focus:ring-blue-500 focus:border-blue-500 font-mono text-sm"
                />
              </div>

              <div className="space-y-2">
                <label className="block text-sm font-medium text-slate-700 dark:text-gray-300">
                  Password (Client Secret)
                </label>
                <input
                  type="password"
                  value={balePassword}
                  onChange={(e) => setBalePassword(e.target.value)}
                  placeholder="Enter Bale gateway password"
                  className="w-full p-2 border border-gray-300 rounded-md bg-background focus:ring-2 focus:ring-blue-500 focus:border-blue-500 font-mono text-sm"
                />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Melipayamak Gateway Settings */}
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <MessageSquare className="h-5 w-5 text-indigo-600" />
              <CardTitle>Melipayamak SMS Gateway Settings</CardTitle>
            </div>
            <CardDescription>
              Configure Melipayamak web service credentials to send SMS OTP
              codes via pattern code.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="flex items-center justify-between p-4 bg-slate-50 rounded-2xl border border-slate-100/50">
              <div className="space-y-0.5">
                <Label
                  htmlFor="melipayamak-status"
                  className="font-bold text-slate-800 text-xs sm:text-sm"
                >
                  Melipayamak Service Status
                </Label>
                <p className="text-[10px] sm:text-xs text-slate-500 font-medium">
                  Enable or disable OTP delivery via Melipayamak SMS.
                </p>
              </div>
              <div className="flex items-center space-x-2">
                <Switch
                  id="melipayamak-status"
                  checked={melipayamakActive}
                  onCheckedChange={setMelipayamakActive}
                />
                <span
                  className={`text-xs font-bold ${melipayamakActive ? "text-green-600" : "text-red-500"}`}
                >
                  {melipayamakActive ? "Active" : "Inactive"}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              <div className="space-y-2">
                <label className="block text-sm font-medium text-slate-700 dark:text-gray-300">
                  Username
                </label>
                <input
                  type="text"
                  value={melipayamakUsername}
                  onChange={(e) => setMelipayamakUsername(e.target.value)}
                  placeholder="Enter Username"
                  className="w-full p-2 border border-gray-300 rounded-md bg-background focus:ring-2 focus:ring-blue-500 focus:border-blue-500 font-mono text-sm"
                />
              </div>

              <div className="space-y-2">
                <label className="block text-sm font-medium text-slate-700 dark:text-gray-300">
                  Password
                </label>
                <input
                  type="password"
                  value={melipayamakPassword}
                  onChange={(e) => setMelipayamakPassword(e.target.value)}
                  placeholder="Enter Password"
                  className="w-full p-2 border border-gray-300 rounded-md bg-background focus:ring-2 focus:ring-blue-500 focus:border-blue-500 font-mono text-sm"
                />
              </div>

              <div className="space-y-2">
                <label className="block text-sm font-medium text-slate-700 dark:text-gray-300">
                  API Key
                </label>
                <input
                  type="password"
                  value={melipayamakApiKey}
                  onChange={(e) => setMelipayamakApiKey(e.target.value)}
                  placeholder="Enter API Key"
                  className="w-full p-2 border border-gray-300 rounded-md bg-background focus:ring-2 focus:ring-blue-500 focus:border-blue-500 font-mono text-sm"
                />
              </div>

              <div className="space-y-2">
                <label className="block text-sm font-medium text-slate-700 dark:text-gray-300">
                  Caller Number (From)
                </label>
                <input
                  type="text"
                  value={melipayamakCallerNumber}
                  onChange={(e) => setMelipayamakCallerNumber(e.target.value)}
                  placeholder="e.g. 5000..."
                  className="w-full p-2 border border-gray-300 rounded-md bg-background focus:ring-2 focus:ring-blue-500 focus:border-blue-500 font-mono text-sm"
                />
              </div>

              <div className="space-y-2">
                <label className="block text-sm font-medium text-slate-700 dark:text-gray-300">
                  SMS Pattern Code (BodyId)
                </label>
                <input
                  type="text"
                  value={melipayamakSmsPatternCode}
                  onChange={(e) => setMelipayamakSmsPatternCode(e.target.value)}
                  placeholder="e.g. 12345"
                  className="w-full p-2 border border-gray-300 rounded-md bg-background focus:ring-2 focus:ring-blue-500 focus:border-blue-500 font-mono text-sm"
                />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Role Permissions */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Shield className="h-5 w-5 text-[#8338ec]" />
                <CardTitle>Role Permissions</CardTitle>
              </div>
              <Button
                onClick={handleSavePermissions}
                disabled={savingPerms}
                size="sm"
                className="bg-[#8338ec] hover:bg-[#6b2cc0] text-white font-bold"
              >
                <Save className="h-4 w-4 mr-1" />
                {savingPerms ? "Saving..." : "Save Permissions"}
              </Button>
            </div>
            <CardDescription>
              Configure what each role can do in the blog section. Admin always
              has full access.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b">
                    <th className="text-left py-3 px-2 font-semibold text-slate-700">
                      Permission
                    </th>
                    {EDITABLE_ROLES.map((role) => (
                      <th
                        key={role}
                        className="text-center py-3 px-4 font-semibold text-slate-700"
                      >
                        {role.replace("_", " ")}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {Object.entries(PERMISSION_LABELS).map(([perm, label]) => (
                    <tr
                      key={perm}
                      className="border-b last:border-b-0 hover:bg-slate-50/50"
                    >
                      <td className="py-3 px-2">
                        <span className="font-medium text-slate-800">
                          {label}
                        </span>
                        <span className="block text-xs text-slate-400 font-mono">
                          {perm}
                        </span>
                      </td>
                      {EDITABLE_ROLES.map((role) => (
                        <td key={role} className="text-center py-3 px-4">
                          <Switch
                            checked={permissions[role]?.[perm] ?? false}
                            onCheckedChange={() => togglePermission(role, perm)}
                          />
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
