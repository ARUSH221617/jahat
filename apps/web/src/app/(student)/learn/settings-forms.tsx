"use client";

import {
  useActionState,
  useEffect,
  useId,
  useRef,
  useState,
  type ChangeEvent,
} from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  Bell,
  Camera,
  CheckCircle2,
  Info,
  LogOut,
  Mic,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Trash2,
  UserRound,
  Volume2,
} from "lucide-react";
import { savePreferences, type SaveState } from "./actions";

const initialState: SaveState = { ok: false };

const ALLOWED_AVATAR_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
]);
const MAX_AVATAR_BYTES = 10 * 1024 * 1024; // 10MB
const PERSIAN_DIGITS = "۰۱۲۳۴۵۶۷۸۹";
const ARABIC_DIGITS = "٠١٢٣٤٥٦٧٨٩";

function normalizeDigits(raw: string): string {
  return raw.replace(/[۰-۹٠-٩]/g, (ch) => {
    const p = PERSIAN_DIGITS.indexOf(ch);
    if (p !== -1) return String(p);
    return String(ARABIC_DIGITS.indexOf(ch));
  });
}

function normalizeIranMobile(raw: string): string | null {
  let value = normalizeDigits(raw).trim().replace(/[\s-]/g, "");
  if (value.startsWith("+98")) value = `0${value.slice(3)}`;
  else if (value.startsWith("0098")) value = `0${value.slice(4)}`;
  else if (value.startsWith("98") && value.length === 12)
    value = `0${value.slice(2)}`;
  else if (value.startsWith("9") && value.length === 10) value = `0${value}`;
  return /^09\d{9}$/.test(value) ? value : null;
}

function SaveStatus({
  pending,
  state,
}: {
  pending: boolean;
  state: SaveState;
}) {
  if (pending) {
    return (
      <p className="settings-feedback is-pending" role="status" aria-live="polite">
        در حال ذخیره تغییرات…
      </p>
    );
  }
  if (state.error) {
    return (
      <p className="settings-feedback is-error" role="status" aria-live="polite">
        <AlertCircle size={18} aria-hidden="true" />
        <span>{state.error}</span>
      </p>
    );
  }
  if (state.ok && state.message) {
    return (
      <p className="settings-feedback is-ok" role="status" aria-live="polite">
        <CheckCircle2 size={18} aria-hidden="true" />
        <span>
          {state.message}
          {state.savedAt ? ` (ساعت ${state.savedAt})` : ""}
        </span>
      </p>
    );
  }
  return null;
}

function SwitchRow({
  name,
  label,
  description,
  defaultChecked,
  onToggle,
}: {
  name: string;
  label: string;
  description?: string;
  defaultChecked: boolean;
  onToggle?: (next: boolean) => void | Promise<void>;
}) {
  const [checked, setChecked] = useState(defaultChecked);
  const labelId = useId();
  const descId = useId();

  return (
    <div className="settings-row settings-switch-row">
      <div className="settings-row-copy">
        <span id={labelId} className="settings-row-label">
          {label}
        </span>
        {description ? (
          <small id={descId} className="settings-row-desc">
            {description}
          </small>
        ) : null}
      </div>
      <input type="hidden" name={name} value={checked ? "on" : "off"} />
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-labelledby={labelId}
        aria-describedby={description ? descId : undefined}
        className={"settings-switch" + (checked ? " is-on" : "")}
        onClick={() => {
          const next = !checked;
          setChecked(next);
          if (onToggle) void onToggle(next);
        }}
      >
        <span className="settings-switch-track" aria-hidden="true">
          <span className="settings-switch-thumb" />
        </span>
        <span className="settings-switch-text">
          {checked ? "فعال" : "غیرفعال"}
        </span>
      </button>
    </div>
  );
}

function PrivacySelect({
  name,
  label,
  defaultValue,
}: {
  name: string;
  label: string;
  defaultValue?: string;
}) {
  return (
    <label className="settings-field">
      <span>{label}</span>
      <select name={name} defaultValue={defaultValue || "everyone"}>
        <option value="everyone">همه</option>
        <option value="contacts">مخاطبین</option>
        <option value="nobody">هیچ‌کس</option>
      </select>
    </label>
  );
}

/* -------------------------------------------------------------------------- */
/* General Settings Form (/learn/settings)                                    */
/* -------------------------------------------------------------------------- */

export function GeneralSettingsForm({
  prefs,
}: {
  prefs: Record<string, string>;
}) {
  const [state, action, pending] = useActionState(savePreferences, initialState);
  const [notifStatus, setNotifStatus] = useState<string>("");

  const handleNotificationToggle = async (next: boolean) => {
    if (!next) {
      setNotifStatus("اعلان‌های وب غیرفعال شدند. برای اعمال نهایی دکمه ذخیره را بزن.");
      return;
    }
    if (typeof window === "undefined" || !("Notification" in window)) {
      setNotifStatus(
        "این مرورگر از اعلان‌های وب پشتیبانی نمی‌کند. فقط اعلان‌های داخل برنامه نمایش داده می‌شوند.",
      );
      return;
    }
    if (Notification.permission === "granted") {
      setNotifStatus("مجوز اعلان مرورگر فعال است.");
      return;
    }
    if (Notification.permission === "denied") {
      setNotifStatus(
        "اعلان‌ها در تنظیمات مرورگر مسدود شده‌اند. از قفل کنار آدرس سایت مجوز را فعال کن.",
      );
      return;
    }
    try {
      const result = await Notification.requestPermission();
      if (result === "granted") {
        setNotifStatus("مجوز اعلان مرورگر تایید شد. برای ثبت تغییرات ذخیره کن.");
      } else {
        setNotifStatus(
          "مجوز اعلان تایید نشد. اعلان‌ها فقط داخل برنامه نمایش داده می‌شوند.",
        );
      }
    } catch {
      setNotifStatus("امکان درخواست مجوز اعلان در این مرورگر وجود نداشت.");
    }
  };

  return (
    <form action={action} className="settings-stack">
      <section className="settings-card">
        <div className="settings-card-head">
          <h2>ظاهر و دسترس‌پذیری</h2>
          <p className="settings-muted">
            حالت نمایش، سرعت انیمیشن‌ها و اندازه خواندن متن را تنظیم کن.
          </p>
        </div>
        <div className="settings-grid-2">
          <label className="settings-field">
            <span>حالت پوسته (تم)</span>
            <select name="theme" defaultValue={prefs.theme || "system"}>
              <option value="system">هماهنگ با دستگاه</option>
              <option value="light">روشن</option>
              <option value="dark">تیره</option>
            </select>
          </label>
          <label className="settings-field">
            <span>حرکت و انیمیشن</span>
            <select name="motion" defaultValue={prefs.motion || "system"}>
              <option value="system">هماهنگ با دستگاه</option>
              <option value="reduce">کاهش حرکت</option>
            </select>
          </label>
          <label className="settings-field">
            <span>اندازه متن محیط یادگیری</span>
            <select name="fontSize" defaultValue={prefs.fontSize || "md"}>
              <option value="sm">کوچک</option>
              <option value="md">معمولی</option>
              <option value="lg">بزرگ (خواناتر)</option>
            </select>
          </label>
        </div>
      </section>

      <section className="settings-card">
        <div className="settings-card-head">
          <h2>
            <Bell size={18} aria-hidden="true" /> اعلان‌ها و صدا
          </h2>
          <p className="settings-muted">
            مدیریت هشدارهای مرورگر و افکت‌های صوتی داخل اپلیکیشن وب.
          </p>
        </div>
        <SwitchRow
          name="notifications"
          label="اعلان‌های وب"
          description="دریافت یادآور مطالعه و پیام‌های تازه در مرورگر (نیازمند اجازه مرورگر)."
          defaultChecked={prefs.notifications === "on"}
          onToggle={handleNotificationToggle}
        />
        {notifStatus ? (
          <p className="settings-inline-note" role="status" aria-live="polite">
            <Info size={16} aria-hidden="true" />
            <span>{notifStatus}</span>
          </p>
        ) : null}
        <SwitchRow
          name="soundEffects"
          label="افکت‌های صوتی داخل برنامه"
          description="پخش صداهای کوتاه هنگام ثبت پاسخ، تکمیل مرحله یا اعلان."
          defaultChecked={prefs.soundEffects !== "off"}
        />
      </section>

      <div className="settings-save-bar">
        <button type="submit" disabled={pending}>
          {pending ? "در حال ذخیره…" : "ذخیره تنظیمات"}
        </button>
        <SaveStatus pending={pending} state={state} />
      </div>
    </form>
  );
}

/* -------------------------------------------------------------------------- */
/* Cache Clear & Logout Actions (/learn/settings)                             */
/* -------------------------------------------------------------------------- */

const SAFE_LOCAL_PREFIXES = ["jahat_ui_", "jahat-ui-", "jahat_pref_", "student_ui_"];

async function clearStudentNonAuthCache(): Promise<number> {
  let clearedCount = 0;
  if (typeof window !== "undefined" && "caches" in window) {
    try {
      const keys = await caches.keys();
      const targetKeys = keys.filter((k) =>
        k.startsWith("jahat-learning-static-"),
      );
      await Promise.all(targetKeys.map((k) => caches.delete(k)));
      clearedCount += targetKeys.length;
    } catch {
      // Ignore cache storage errors in restricted contexts
    }
  }
  if (typeof window !== "undefined") {
    try {
      const toRemove: string[] = [];
      for (let i = 0; i < window.localStorage.length; i++) {
        const key = window.localStorage.key(i);
        if (key && SAFE_LOCAL_PREFIXES.some((p) => key.startsWith(p))) {
          toRemove.push(key);
        }
      }
      for (const key of toRemove) {
        window.localStorage.removeItem(key);
        clearedCount += 1;
      }
    } catch {
      // Ignore localStorage access errors
    }
  }
  return clearedCount;
}

export function CacheAndLogoutActions() {
  const router = useRouter();
  const [confirmCache, setConfirmCache] = useState(false);
  const [cacheMessage, setCacheMessage] = useState("");
  const [clearing, setClearing] = useState(false);

  const [confirmLogout, setConfirmLogout] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState("");

  const handleClearCache = async () => {
    setClearing(true);
    setCacheMessage("");
    try {
      const count = await clearStudentNonAuthCache();
      setConfirmCache(false);
      setCacheMessage(
        count > 0
          ? "حافظه پنهان فایل‌های ایستا و تنظیمات موقت رابط کاربری پاک شد."
          : "حافظه پنهان از پیش خالی بود.",
      );
    } finally {
      setClearing(false);
    }
  };

  const handleLogout = async () => {
    setLoggingOut(true);
    setLogoutError("");
    try {
      const res = await fetch("/api/auth/logout", { method: "POST" });
      if (!res.ok) {
        setLogoutError("خروج از حساب با خطا مواجه شد. دوباره تلاش کنید.");
        setLoggingOut(false);
        return;
      }
      router.replace("/login");
      router.refresh();
    } catch {
      setLogoutError("خطا در ارتباط با سرور هنگام خروج از حساب.");
      setLoggingOut(false);
    }
  };

  return (
    <section className="settings-card">
      <div className="settings-card-head">
        <h2>حافظه پنهان و خروج از حساب</h2>
        <p className="settings-muted">
          پاک کردن حافظه پنهان وب تنها فایل‌های ایستا و ترجیحات موقت رابط کاربری
          را حذف می‌کند و به اطلاعات سرور، ورود یا کدهای تایید دست نمی‌زند.
        </p>
      </div>

      <div className="settings-action-group">
        {!confirmCache ? (
          <button
            type="button"
            className="settings-btn-secondary"
            onClick={() => {
              setCacheMessage("");
              setConfirmCache(true);
            }}
          >
            <Trash2 size={18} aria-hidden="true" />
            پاک کردن حافظه پنهان
          </button>
        ) : (
          <div className="settings-confirm-box" role="alertdialog" aria-label="تایید پاک کردن حافظه پنهان">
            <p>آیا مطمئنی می‌خواهی حافظه پنهان وب پاک شود؟</p>
            <div className="row">
              <button
                type="button"
                className="settings-btn-secondary"
                disabled={clearing}
                onClick={handleClearCache}
              >
                {clearing ? "در حال پاک کردن…" : "بله، پاک کن"}
              </button>
              <button
                type="button"
                className="settings-btn-ghost"
                disabled={clearing}
                onClick={() => setConfirmCache(false)}
              >
                انصراف
              </button>
            </div>
          </div>
        )}

        {cacheMessage ? (
          <p className="settings-feedback is-ok" role="status" aria-live="polite">
            <CheckCircle2 size={18} aria-hidden="true" />
            <span>{cacheMessage}</span>
          </p>
        ) : null}
      </div>

      <div className="settings-divider" />

      <div className="settings-action-group">
        {!confirmLogout ? (
          <button
            type="button"
            className="settings-btn-danger"
            onClick={() => {
              setLogoutError("");
              setConfirmLogout(true);
            }}
          >
            <LogOut size={18} aria-hidden="true" />
            خروج از حساب
          </button>
        ) : (
          <div className="settings-confirm-box is-danger" role="alertdialog" aria-label="تایید خروج از حساب">
            <p>برای خروج از حساب کاربری در این مرورگر مطمئن هستی؟</p>
            <div className="row">
              <button
                type="button"
                className="settings-btn-danger"
                disabled={loggingOut}
                onClick={handleLogout}
              >
                {loggingOut ? "در حال خروج…" : "بله، خارج شو"}
              </button>
              <button
                type="button"
                className="settings-btn-ghost"
                disabled={loggingOut}
                onClick={() => setConfirmLogout(false)}
              >
                انصراف
              </button>
            </div>
          </div>
        )}

        {logoutError ? (
          <p className="settings-feedback is-error" role="status" aria-live="polite">
            <AlertCircle size={18} aria-hidden="true" />
            <span>{logoutError}</span>
          </p>
        ) : null}
      </div>
    </section>
  );
}

/* -------------------------------------------------------------------------- */
/* Profile Avatar Uploader (/learn/profile/edit)                              */
/* -------------------------------------------------------------------------- */

export function ProfileAvatarUploader({
  initialAvatar,
  name,
}: {
  initialAvatar?: string | null;
  name?: string | null;
}) {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(
    initialAvatar ?? null,
  );
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [lastFile, setLastFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [statusText, setStatusText] = useState("");
  const [errorText, setErrorText] = useState("");

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const uploadFile = async (file: File) => {
    setErrorText("");
    setStatusText("در حال آماده‌سازی بارگذاری…");
    setUploading(true);
    setLastFile(file);

    try {
      const presignRes = await fetch("/api/upload", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          filename: file.name,
          contentType: file.type,
          fileSize: file.size,
        }),
      });
      const presignData = await presignRes.json();
      if (!presignRes.ok || !presignData?.uploadUrl || !presignData?.fileUrl) {
        throw new Error(
          presignData?.error || "دریافت آدرس بارگذاری تصویر ناموفق بود.",
        );
      }

      setStatusText("در حال ارسال تصویر…");
      const putRes = await fetch(presignData.uploadUrl, {
        method: "PUT",
        headers: { "Content-Type": file.type },
        body: file,
      });
      if (!putRes.ok) {
        throw new Error("ارسال فایل تصویر به فضای ذخیره‌سازی ناموفق بود.");
      }

      setStatusText("در حال ثبت در پروفایل…");
      const saveRes = await fetch("/api/user/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ avatar: presignData.fileUrl }),
      });
      const saveData = await saveRes.json();
      if (!saveRes.ok) {
        throw new Error(saveData?.error || "به‌روزرسانی تصویر پروفایل ناموفق بود.");
      }

      setAvatarUrl(presignData.fileUrl);
      setStatusText("تصویر پروفایل با موفقیت به‌روزرسانی شد.");
      router.refresh();
    } catch (err) {
      setStatusText("");
      setErrorText(
        err instanceof Error ? err.message : "خطا در بارگذاری تصویر پروفایل.",
      );
    } finally {
      setUploading(false);
    }
  };

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!ALLOWED_AVATAR_TYPES.has(file.type.toLowerCase())) {
      setErrorText("فقط تصاویر JPEG، PNG یا WebP مجاز هستند.");
      event.target.value = "";
      return;
    }
    if (file.size > MAX_AVATAR_BYTES) {
      setErrorText("حجم تصویر نباید بیشتر از ۱۰ مگابایت باشد.");
      event.target.value = "";
      return;
    }
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl(URL.createObjectURL(file));
    void uploadFile(file);
  };

  const displaySrc = previewUrl || avatarUrl;

  return (
    <div className="settings-avatar-editor">
      <div className="settings-avatar-frame" aria-hidden="true">
        {displaySrc ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={displaySrc}
            alt=""
            className="settings-avatar-img"
            width={76}
            height={76}
          />
        ) : (
          <UserRound size={34} />
        )}
      </div>
      <div className="settings-avatar-controls">
        <strong>تصویر پروفایل</strong>
        <small className="settings-muted">
          {name ? `نمایش کنار نام «${name}» — ` : ""}فرمت‌های JPG، PNG یا WebP تا
          ۱۰ مگابایت.
        </small>
        <div className="row">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="settings-sr-only"
            onChange={handleFileChange}
            aria-label="انتخاب تصویر پروفایل"
          />
          <button
            type="button"
            className="settings-btn-secondary"
            disabled={uploading}
            onClick={() => fileInputRef.current?.click()}
          >
            <Camera size={18} aria-hidden="true" />
            {uploading ? "در حال بارگذاری…" : "تغییر تصویر"}
          </button>
          {errorText && lastFile ? (
            <button
              type="button"
              className="settings-btn-ghost"
              disabled={uploading}
              onClick={() => void uploadFile(lastFile)}
            >
              <RefreshCw size={16} aria-hidden="true" />
              تلاش دوباره
            </button>
          ) : null}
        </div>
        {statusText ? (
          <p
            className={
              "settings-feedback " + (uploading ? "is-pending" : "is-ok")
            }
            role="status"
            aria-live="polite"
          >
            {!uploading ? <CheckCircle2 size={16} aria-hidden="true" /> : null}
            <span>{statusText}</span>
          </p>
        ) : null}
        {errorText ? (
          <p className="settings-feedback is-error" role="status" aria-live="polite">
            <AlertCircle size={16} aria-hidden="true" />
            <span>{errorText}</span>
          </p>
        ) : null}
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Edit Profile Form (/learn/profile/edit)                                    */
/* -------------------------------------------------------------------------- */

const GRADE_OPTIONS = [
  "هفتم",
  "هشتم",
  "نهم",
  "دهم",
  "یازدهم",
  "دوازدهم",
  "فارغ‌التحصیل / کنکور",
  "سایر",
];

export function EditProfileForm({
  name,
  prefs,
  avatar,
}: {
  name?: string | null;
  prefs: Record<string, string>;
  avatar?: string | null;
}) {
  const [state, action, pending] = useActionState(savePreferences, initialState);
  const gradeListId = useId();

  return (
    <div className="settings-stack">
      <section className="settings-card">
        <div className="settings-card-head">
          <h2>تصویر و هویت کاربری</h2>
          <p className="settings-muted">
            تصویر، نام نمایشی و اطلاعات پایه یادگیری خود را به‌روز نگه دار.
          </p>
        </div>

        <ProfileAvatarUploader initialAvatar={avatar} name={name} />

        <div className="settings-divider" />

        <form action={action} className="settings-stack-sm">
          <label className="settings-field">
            <span>نام و نام خانوادگی</span>
            <input
              name="name"
              defaultValue={name ?? ""}
              required
              maxLength={60}
              placeholder="مثال: علی رضایی"
            />
          </label>

          <label className="settings-field">
            <span>پایه تحصیلی</span>
            <input
              name="grade"
              list={gradeListId}
              defaultValue={prefs.grade || ""}
              maxLength={60}
              placeholder="انتخاب یا تایپ پایه تحصیلی"
            />
            <datalist id={gradeListId}>
              {GRADE_OPTIONS.map((g) => (
                <option key={g} value={g} />
              ))}
            </datalist>
          </label>

          <label className="settings-field">
            <span>هدف یادگیری</span>
            <input
              name="goal"
              defaultValue={prefs.goal || ""}
              maxLength={120}
              placeholder="مثال: آمادگی امتحان نهایی یا قبولی کنکور"
            />
          </label>

          <div className="settings-save-bar">
            <button type="submit" disabled={pending}>
              {pending ? "در حال ذخیره…" : "ذخیره تغییرات"}
            </button>
            <SaveStatus pending={pending} state={state} />
          </div>
        </form>
      </section>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Optional Phone Number Change with OTP (/learn/profile/edit)                */
/* -------------------------------------------------------------------------- */

export function PhoneChangeCard({
  currentMobile,
}: {
  currentMobile: string;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState<"phone" | "otp">("phone");
  const [newMobile, setNewMobile] = useState("");
  const [otpCode, setOtpCode] = useState("");
  const [cooldown, setCooldown] = useState(0);
  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    if (cooldown <= 0) return;
    const id = window.setInterval(() => {
      setCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(id);
  }, [cooldown]);

  const sendOtp = async () => {
    setErrorMsg("");
    setStatusMsg("");
    const normalized = normalizeIranMobile(newMobile);
    if (!normalized) {
      setErrorMsg("شماره موبایل معتبر وارد کن (مثال: 09123456789).");
      return;
    }
    if (normalized === currentMobile) {
      setErrorMsg("این شماره با شماره فعلی حساب تو یکسان است.");
      return;
    }

    setBusy(true);
    try {
      const res = await fetch("/api/auth/send-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mobile: normalized }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data?.error || "ارسال کد تایید ناموفق بود.");
        return;
      }
      setNewMobile(normalized);
      setStep("otp");
      setCooldown(60);
      setStatusMsg("کد تایید به شماره جدید ارسال شد.");
    } catch {
      setErrorMsg("خطا در ارتباط با سرور هنگام ارسال کد تایید.");
    } finally {
      setBusy(false);
    }
  };

  const verifyAndUpdate = async () => {
    setErrorMsg("");
    setStatusMsg("");
    const normalized = normalizeIranMobile(newMobile);
    const cleanedOtp = normalizeDigits(otpCode).replace(/\D/g, "");
    if (!normalized) {
      setErrorMsg("شماره موبایل نامعتبر است.");
      return;
    }
    if (cleanedOtp.length < 4) {
      setErrorMsg("کد تایید ارسال‌شده را کامل وارد کن.");
      return;
    }

    setBusy(true);
    try {
      const res = await fetch("/api/user/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mobile: normalized, otpCode: cleanedOtp }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data?.error || "تایید کد و تغییر شماره ناموفق بود.");
        return;
      }
      setStatusMsg("شماره موبایل با موفقیت تغییر کرد.");
      setStep("phone");
      setOtpCode("");
      setNewMobile("");
      setOpen(false);
      router.refresh();
    } catch {
      setErrorMsg("خطا در ارتباط با سرور هنگام تغییر شماره.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="settings-card">
      <div className="settings-card-head">
        <h2>
          <Smartphone size={18} aria-hidden="true" /> شماره موبایل حساب
        </h2>
        <p className="settings-muted">
          شماره فعلی:{" "}
          <bdi dir="ltr" className="settings-mono">
            {currentMobile}
          </bdi>
        </p>
      </div>

      {!open ? (
        <button
          type="button"
          className="settings-btn-secondary"
          onClick={() => {
            setOpen(true);
            setErrorMsg("");
            setStatusMsg("");
          }}
        >
          تغییر شماره موبایل (با کد تایید)
        </button>
      ) : (
        <div className="settings-stack-sm">
          {step === "phone" ? (
            <>
              <label className="settings-field">
                <span>شماره موبایل جدید</span>
                <input
                  type="tel"
                  dir="ltr"
                  inputMode="tel"
                  value={newMobile}
                  onChange={(e) => setNewMobile(e.target.value)}
                  placeholder="09123456789"
                  autoComplete="tel"
                />
              </label>
              <div className="row">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void sendOtp()}
                >
                  {busy ? "در حال ارسال…" : "ارسال کد تایید"}
                </button>
                <button
                  type="button"
                  className="settings-btn-ghost"
                  disabled={busy}
                  onClick={() => {
                    setOpen(false);
                    setErrorMsg("");
                  }}
                >
                  انصراف
                </button>
              </div>
            </>
          ) : (
            <>
              <p className="settings-muted">
                کد تایید ارسال‌شده به{" "}
                <bdi dir="ltr" className="settings-mono">
                  {newMobile}
                </bdi>{" "}
                را وارد کن.
              </p>
              <label className="settings-field">
                <span>کد تایید پیامکی</span>
                <input
                  type="text"
                  dir="ltr"
                  inputMode="numeric"
                  maxLength={8}
                  value={otpCode}
                  onChange={(e) => setOtpCode(e.target.value)}
                  placeholder="------"
                  autoComplete="one-time-code"
                />
              </label>
              <div className="row">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void verifyAndUpdate()}
                >
                  {busy ? "در حال بررسی…" : "تایید و ثبت شماره"}
                </button>
                <button
                  type="button"
                  className="settings-btn-secondary"
                  disabled={busy || cooldown > 0}
                  onClick={() => void sendOtp()}
                >
                  {cooldown > 0
                    ? `ارسال مجدد (${cooldown} ثانیه)`
                    : "ارسال مجدد کد"}
                </button>
                <button
                  type="button"
                  className="settings-btn-ghost"
                  disabled={busy}
                  onClick={() => {
                    setStep("phone");
                    setOtpCode("");
                    setErrorMsg("");
                  }}
                >
                  اصلاح شماره
                </button>
              </div>
            </>
          )}
        </div>
      )}

      {statusMsg ? (
        <p className="settings-feedback is-ok" role="status" aria-live="polite">
          <CheckCircle2 size={18} aria-hidden="true" />
          <span>{statusMsg}</span>
        </p>
      ) : null}
      {errorMsg ? (
        <p className="settings-feedback is-error" role="status" aria-live="polite">
          <AlertCircle size={18} aria-hidden="true" />
          <span>{errorMsg}</span>
        </p>
      ) : null}
    </section>
  );
}

/* -------------------------------------------------------------------------- */
/* Chat Settings Form (/learn/settings/chat)                                  */
/* -------------------------------------------------------------------------- */

export function ChatSettingsForm({
  prefs,
}: {
  prefs: Record<string, string>;
}) {
  const [state, action, pending] = useActionState(savePreferences, initialState);
  const [chatCacheMsg, setChatCacheMsg] = useState("");
  const [confirmClearChat, setConfirmClearChat] = useState(false);

  const handleClearChatCache = () => {
    let removed = 0;
    if (typeof window !== "undefined") {
      try {
        const keys: string[] = [];
        for (let i = 0; i < window.localStorage.length; i++) {
          const k = window.localStorage.key(i);
          if (k && (k.startsWith("jahat_chat_") || k.startsWith("chat_cache_"))) {
            keys.push(k);
          }
        }
        for (const k of keys) {
          window.localStorage.removeItem(k);
          removed += 1;
        }
      } catch {
        // Ignore storage errors
      }
    }
    setConfirmClearChat(false);
    setChatCacheMsg(
      removed > 0
        ? "حافظه پنهان محلی گفتگو پاک شد."
        : "حافظه پنهان گفتگو از پیش خالی بود.",
    );
  };

  return (
    <form action={action} className="settings-stack">
      <section className="settings-card">
        <div className="settings-card-head">
          <h2>
            <ShieldCheck size={18} aria-hidden="true" /> حریم خصوصی و امنیت
          </h2>
          <p className="settings-muted">
            مشخص کن چه کسانی می‌توانند وضعیت، شماره تماس یا پیام‌های تو را
            ببینند.
          </p>
        </div>
        <div className="settings-grid-2">
          <PrivacySelect
            name="chatLastSeen"
            label="آخرین بازدید و وضعیت آنلاین"
            defaultValue={prefs.chatLastSeen}
          />
          <PrivacySelect
            name="chatPhoneVisibility"
            label="نمایش شماره موبایل"
            defaultValue={prefs.chatPhoneVisibility}
          />
          <PrivacySelect
            name="chatDirectPrivacy"
            label="اجازه پیام مستقیم"
            defaultValue={prefs.chatDirectPrivacy}
          />
          <PrivacySelect
            name="chatGroupInvite"
            label="اجازه دعوت به گروه"
            defaultValue={prefs.chatGroupInvite}
          />
        </div>
        <SwitchRow
          name="chatReadReceipts"
          label="تأییدیه خواندن پیام‌ها"
          description="با خاموش کردن این گزینه، وضعیت خوانده‌شدن پیام‌های دیگران هم نمایش داده نمی‌شود."
          defaultChecked={prefs.chatReadReceipts !== "off"}
        />
      </section>

      <section className="settings-card">
        <div className="settings-card-head">
          <h2>دریافت و همگام‌سازی</h2>
          <p className="settings-muted">
            نحوه به‌روزرسانی پیام‌های تازه و پاک‌سازی کش محلی گفتگو.
          </p>
        </div>
        <label className="settings-field">
          <span>دریافت پیام تازه</span>
          <select name="chat" defaultValue={prefs.chat || "auto"}>
            <option value="auto">خودکار</option>
            <option value="manual">دستی</option>
          </select>
        </label>
        <div className="settings-action-group">
          {!confirmClearChat ? (
            <button
              type="button"
              className="settings-btn-secondary"
              onClick={() => {
                setChatCacheMsg("");
                setConfirmClearChat(true);
              }}
            >
              <Trash2 size={18} aria-hidden="true" />
              پاک کردن حافظه پنهان گفتگو
            </button>
          ) : (
            <div className="settings-confirm-box" role="alertdialog" aria-label="تایید پاک کردن حافظه گفتگو">
              <p>کش موقت گفتگو در این مرورگر پاک شود؟ پیام‌های سرور حذف نمی‌شوند.</p>
              <div className="row">
                <button
                  type="button"
                  className="settings-btn-secondary"
                  onClick={handleClearChatCache}
                >
                  بله، پاک کن
                </button>
                <button
                  type="button"
                  className="settings-btn-ghost"
                  onClick={() => setConfirmClearChat(false)}
                >
                  انصراف
                </button>
              </div>
            </div>
          )}
          {chatCacheMsg ? (
            <p className="settings-feedback is-ok" role="status" aria-live="polite">
              <CheckCircle2 size={16} aria-hidden="true" />
              <span>{chatCacheMsg}</span>
            </p>
          ) : null}
        </div>
      </section>

      <section className="settings-card">
        <div className="settings-card-head">
          <h2>
            <Volume2 size={18} aria-hidden="true" /> اعلان‌ها و ظاهر گفتگو
          </h2>
          <p className="settings-muted">
            تنظیمات صدا، پیش‌نمایش پیام و راحتی تایپ در صفحه گفتگو.
          </p>
        </div>
        <SwitchRow
          name="chatSound"
          label="صدای پیام جدید"
          defaultChecked={prefs.chatSound !== "off"}
        />
        <SwitchRow
          name="chatPreview"
          label="نمایش پیش‌نمایش متن در اعلان"
          defaultChecked={prefs.chatPreview !== "off"}
        />
        <SwitchRow
          name="chatEnterToSend"
          label="ارسال پیام با کلید Enter"
          description="در صورت خاموش بودن، با Shift+Enter یا دکمه ارسال پیام فرستاده می‌شود."
          defaultChecked={prefs.chatEnterToSend !== "off"}
        />
        <label className="settings-field">
          <span>اندازه فونت گفتگو</span>
          <select name="chatFontSize" defaultValue={prefs.chatFontSize || "md"}>
            <option value="sm">کوچک</option>
            <option value="md">معمولی</option>
            <option value="lg">بزرگ</option>
          </select>
        </label>
      </section>

      <div className="settings-save-bar">
        <button type="submit" disabled={pending}>
          {pending ? "در حال ذخیره…" : "ذخیره تنظیمات گفتگو"}
        </button>
        <SaveStatus pending={pending} state={state} />
      </div>
    </form>
  );
}

/* -------------------------------------------------------------------------- */
/* AI Settings Form (/learn/settings/ai)                                      */
/* -------------------------------------------------------------------------- */

export function AiSettingsForm({ prefs }: { prefs: Record<string, string> }) {
  const [state, action, pending] = useActionState(savePreferences, initialState);
  const [caps, setCaps] = useState<{
    checked: boolean;
    mediaRecorder: boolean;
    speechRecognition: boolean;
  }>({ checked: false, mediaRecorder: false, speechRecognition: false });

  useEffect(() => {
    const win = window as unknown as {
      MediaRecorder?: unknown;
      SpeechRecognition?: unknown;
      webkitSpeechRecognition?: unknown;
    };
    setCaps({
      checked: true,
      mediaRecorder: typeof win.MediaRecorder !== "undefined",
      speechRecognition:
        typeof win.SpeechRecognition !== "undefined" ||
        typeof win.webkitSpeechRecognition !== "undefined",
    });
  }, []);

  return (
    <form action={action} className="settings-stack">
      <section className="settings-card">
        <div className="settings-card-head">
          <h2>
            <Mic size={18} aria-hidden="true" /> ورودی صوتی در گفتگو
          </h2>
          <p className="settings-muted">
            ضبط صدا فقط با کلیک مستقیم تو و پس از اجازه مرورگر فعال می‌شود.
          </p>
        </div>

        <label className="settings-field">
          <span>استفاده از ورودی صوتی</span>
          <select name="voice" defaultValue={prefs.voice || "off"}>
            <option value="off">خاموش</option>
            <option value="on">با درخواست من و اجازه مرورگر</option>
          </select>
        </label>

        {caps.checked ? (
          <div className="settings-capability-list" role="status" aria-live="polite">
            <span className={"settings-chip " + (caps.mediaRecorder ? "is-ok" : "is-muted")}>
              ضبط صدا (MediaRecorder): {caps.mediaRecorder ? "پشتیبانی می‌شود" : "پشتیبانی نمی‌شود"}
            </span>
            <span className={"settings-chip " + (caps.speechRecognition ? "is-ok" : "is-muted")}>
              تبدیل گفتار مرورگر (SpeechRecognition):{" "}
              {caps.speechRecognition ? "پشتیبانی می‌شود" : "در این مرورگر موجود نیست"}
            </span>
          </div>
        ) : null}
      </section>

      <section className="settings-card">
        <div className="settings-card-head">
          <h2>
            <Sparkles size={18} aria-hidden="true" /> زبان و سبک پاسخگویی
          </h2>
          <p className="settings-muted">
            تنظیم زبان ترجیحی و لحن توضیح‌های جهت‌یار در پاسخ به پرسش‌ها.
          </p>
        </div>
        <div className="settings-grid-2">
          <label className="settings-field">
            <span>زبان پاسخگویی و گفتار</span>
            <select name="aiLanguage" defaultValue={prefs.aiLanguage || "fa-IR"}>
              <option value="fa-IR">فارسی</option>
              <option value="en-US">انگلیسی</option>
              <option value="auto">خودکار (همگام با پرسش)</option>
            </select>
          </label>
          <label className="settings-field">
            <span>سبک پاسخگویی هوش مصنوعی</span>
            <select
              name="aiStyle"
              defaultValue={prefs.aiStyle || "step_by_step"}
            >
              <option value="concise">خلاصه و سریع</option>
              <option value="detailed">توضیح کامل</option>
              <option value="step_by_step">گام‌به‌گام آموزشی</option>
            </select>
          </label>
        </div>
      </section>

      <div className="settings-save-bar">
        <button type="submit" disabled={pending}>
          {pending ? "در حال ذخیره…" : "ذخیره تنظیمات هوش مصنوعی"}
        </button>
        <SaveStatus pending={pending} state={state} />
      </div>
    </form>
  );
}
