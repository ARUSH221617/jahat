"use client";

import React, { useState, useMemo } from "react";
import {
  X,
  Database,
  Plus,
  Layers,
  Sparkles,
  Sliders,
  CheckCircle2,
  HardDrive,
  Cpu,
  ArrowRight,
  ShieldAlert,
  Play,
  RotateCcw,
} from "lucide-react";
import { toast } from "sonner";
import {
  TableCategory,
  CustomAdvancedCheckOptions,
  CategorizedTableGroup,
} from "@/types/backups";

interface CreateBackupWizardModalProps {
  isOpen: boolean;
  onClose: () => void;
  onRunBackup: (options: CustomAdvancedCheckOptions) => Promise<void>;
  isRunning?: boolean;
  initialCategories?: CategorizedTableGroup[];
}

export function CreateBackupWizardModal({
  isOpen,
  onClose,
  onRunBackup,
  isRunning = false,
  initialCategories = [],
}: CreateBackupWizardModalProps) {
  const [currentStep, setCurrentStep] = useState<1 | 2 | 3>(1);

  // Step 1: Specs
  const [backupType, setBackupType] = useState<"FULL" | "DIFF">("FULL");
  const [label, setLabel] = useState("");
  const [notes, setNotes] = useState("");

  // Step 2: Scope & Domains
  const [categories, setCategories] = useState<CategorizedTableGroup[]>(initialCategories);
  const [selectedTables, setSelectedTables] = useState<string[]>(() =>
    initialCategories.flatMap((c) => c.tables).map((t) => t.name)
  );
  const [excludeVectorIndexes, setExcludeVectorIndexes] = useState(true);
  const [includeRawMasters, setIncludeRawMasters] = useState(false);
  const [includeHlsSegments, setIncludeHlsSegments] = useState(false);

  // Step 3: Compression
  const [compressionLevel, setCompressionLevel] = useState<number>(3);

  // Reset steps on open
  React.useEffect(() => {
    if (isOpen) {
      setCurrentStep(1);
    }
  }, [isOpen]);

  const toggleCategory = (catGroup: CategorizedTableGroup) => {
    const tableNames = catGroup.tables.map((t) => t.name);
    const isAllSelected = tableNames.every((t) => selectedTables.includes(t));
    if (isAllSelected) {
      setSelectedTables((prev) => prev.filter((t) => !tableNames.includes(t)));
    } else {
      setSelectedTables((prev) => Array.from(new Set([...prev, ...tableNames])));
    }
  };

  const handleLaunch = async () => {
    const options: CustomAdvancedCheckOptions = {
      scope: backupType === "FULL" ? "FULL" : "SELECTIVE",
      includedTables: selectedTables,
      excludedTables: [],
      excludeVectorIndexes,
      mediaPaths: {
        includeRawMasters,
        includeHlsSegments,
        includeExamSubmissions: true,
        includeAvatars: true,
      },
      compressionLevel,
      runPreflightCheck: true,
    };

    try {
      await onRunBackup(options);
      onClose();
    } catch {
      // Error handled by parent
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-200" dir="rtl">
      <div className="rounded-[28px] bg-card border-2 border-border p-6 md:p-8 max-w-2xl w-full shadow-2xl space-y-6 relative max-h-[90vh] overflow-y-auto">
        {/* Close Button */}
        <button
          onClick={onClose}
          className="p-2 rounded-full hover:bg-muted text-muted-foreground hover:text-foreground absolute left-6 top-6 transition"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Wizard Header & Stepper */}
        <div className="space-y-4">
          <div className="flex items-center gap-2.5">
            <div className="p-2.5 rounded-[16px] bg-primary/10 text-primary">
              <Database className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-black text-foreground">
                ویزارد ایجاد نسخه پشتیبان جدید
              </h2>
              <p className="text-xs text-muted-foreground">
                پیکربندی گام‌به‌گام نوع اسنپ‌شات، دامنه‌های پایگاه‌داده و الگوریتم فشرده‌سازی Zstandard.
              </p>
            </div>
          </div>

          {/* Stepper Indicator */}
          <div className="grid grid-cols-3 gap-2 pt-2">
            <div
              className={`p-2.5 rounded-[14px] text-center text-xs font-bold transition border ${
                currentStep === 1
                  ? "bg-primary text-primary-foreground border-transparent shadow-xs"
                  : currentStep > 1
                  ? "bg-[#00c9a7]/10 text-[#00c9a7] border-[#00c9a7]/30"
                  : "bg-muted/40 text-muted-foreground border-border/70"
              }`}
            >
              ۱. مشخصات اولیه
            </div>
            <div
              className={`p-2.5 rounded-[14px] text-center text-xs font-bold transition border ${
                currentStep === 2
                  ? "bg-primary text-primary-foreground border-transparent shadow-xs"
                  : currentStep > 2
                  ? "bg-[#00c9a7]/10 text-[#00c9a7] border-[#00c9a7]/30"
                  : "bg-muted/40 text-muted-foreground border-border/70"
              }`}
            >
              ۲. قلمرو و دامنه‌ها
            </div>
            <div
              className={`p-2.5 rounded-[14px] text-center text-xs font-bold transition border ${
                currentStep === 3
                  ? "bg-primary text-primary-foreground border-transparent shadow-xs"
                  : "bg-muted/40 text-muted-foreground border-border/70"
              }`}
            >
              ۳. فشرده‌سازی و اجرا
            </div>
          </div>
        </div>

        {/* STEP 1: Specs */}
        {currentStep === 1 && (
          <div className="space-y-5 animate-in fade-in duration-150">
            <div className="space-y-2">
              <label className="text-xs font-bold text-foreground block">
                نوع نسخه پشتیبان (Backup Type):
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div
                  onClick={() => setBackupType("FULL")}
                  className={`p-4 rounded-[20px] border cursor-pointer transition space-y-1.5 ${
                    backupType === "FULL"
                      ? "bg-primary/10 border-primary shadow-xs"
                      : "bg-muted/30 border-border/60 hover:bg-muted/50"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-black text-primary">
                      پشتیبان کامل (Full Snapshot)
                    </span>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-primary/20 text-primary">
                      پیش‌فرض
                    </span>
                  </div>
                  <p className="text-[11px] text-muted-foreground leading-relaxed">
                    ایجاد اسنپ‌شات مستقل و جامع از تمام جداول به همراه نگهداری طولانی‌مدت در S3.
                  </p>
                </div>

                <div
                  onClick={() => setBackupType("DIFF")}
                  className={`p-4 rounded-[20px] border cursor-pointer transition space-y-1.5 ${
                    backupType === "DIFF"
                      ? "bg-[#7122fa]/10 border-[#7122fa] shadow-xs"
                      : "bg-muted/30 border-border/60 hover:bg-muted/50"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-black text-[#7122fa]">
                      تفاضلی سریع (Differential)
                    </span>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#7122fa]/20 text-[#7122fa]">
                      کم‌حجم
                    </span>
                  </div>
                  <p className="text-[11px] text-muted-foreground leading-relaxed">
                    فقط تغییرات اعمال‌شده پس از آخرین اسنپ‌شات کامل (صرفه‌جویی در فضای ابری).
                  </p>
                </div>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-foreground block">
                برچسب یا نام شناسه اختیاری:
              </label>
              <input
                type="text"
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                placeholder="مثلاً: قبل از آزمون جامع آذر ماه یا قبل از استقرار نسخه جدید"
                className="w-full px-4 py-2.5 rounded-[16px] bg-muted/50 border border-border/80 text-xs text-foreground focus:outline-none focus:border-primary"
              />
            </div>

            <div className="pt-2 flex items-center justify-between border-t border-border/60">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-xs font-bold text-muted-foreground hover:bg-muted rounded-[14px]"
              >
                انصراف
              </button>
              <button
                type="button"
                onClick={() => setCurrentStep(2)}
                className="px-6 py-2.5 rounded-[18px] bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-black transition flex items-center gap-2 shadow-xs"
              >
                <span>مرحله بعد: قلمرو جداول</span>
                <ArrowRight className="w-4 h-4 rotate-180" />
              </button>
            </div>
          </div>
        )}

        {/* STEP 2: Scope & Domains */}
        {currentStep === 2 && (
          <div className="space-y-5 animate-in fade-in duration-150">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold text-foreground">
                  دامنه‌های دیتابیس ({selectedTables.length} جدول انتخاب شده):
                </label>
                <div className="flex items-center gap-2 text-[11px]">
                  <button
                    type="button"
                    onClick={() =>
                      setSelectedTables(categories.flatMap((c) => c.tables).map((t) => t.name))
                    }
                    className="text-primary hover:underline font-bold"
                  >
                    انتخاب همه
                  </button>
                  <span>•</span>
                  <button
                    type="button"
                    onClick={() => setSelectedTables([])}
                    className="text-muted-foreground hover:underline"
                  >
                    لغو همه
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-56 overflow-y-auto p-1">
                {categories.map((cat) => {
                  const tableNames = cat.tables.map((t) => t.name);
                  const isAllSelected = tableNames.every((t) => selectedTables.includes(t));
                  const isSomeSelected =
                    tableNames.some((t) => selectedTables.includes(t)) && !isAllSelected;

                  return (
                    <div
                      key={cat.category}
                      onClick={() => toggleCategory(cat)}
                      className={`p-3 rounded-[16px] border cursor-pointer transition flex items-center justify-between ${
                        isAllSelected
                          ? "bg-primary/10 border-primary"
                          : isSomeSelected
                          ? "bg-muted/60 border-primary/40"
                          : "bg-muted/30 border-border/70 hover:bg-muted/50"
                      }`}
                    >
                      <div className="space-y-0.5">
                        <span className="text-xs font-bold text-foreground block">
                          {cat.labelFa || cat.category}
                        </span>
                        <span className="text-[10px] text-muted-foreground">
                          {cat.tables.length} جدول
                        </span>
                      </div>
                      <span
                        className={`text-xs font-bold ${
                          isAllSelected ? "text-primary" : "text-muted-foreground"
                        }`}
                      >
                        {isAllSelected ? "✓" : isSomeSelected ? "−" : "+"}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* AI Vector & Media Exclusion Toggles */}
            <div className="space-y-2 pt-2 border-t border-border/50">
              <label className="text-xs font-bold text-foreground block">
                بهینه‌سازی حجم داده‌های حجیم:
              </label>
              <div className="space-y-2 text-xs">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={excludeVectorIndexes}
                    onChange={(e) => setExcludeVectorIndexes(e.target.checked)}
                    className="rounded text-primary focus:ring-0"
                  />
                  <span>استثنا کردن ایندکس‌های سنگین برداری هوش مصنوعی (pgvector HNSW)</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={includeRawMasters}
                    onChange={(e) => setIncludeRawMasters(e.target.checked)}
                    className="rounded text-primary focus:ring-0"
                  />
                  <span>شامل شدن فایل‌های خام ویدیویی مستر (حجم بسیار بالا)</span>
                </label>
              </div>
            </div>

            <div className="pt-2 flex items-center justify-between border-t border-border/60">
              <button
                type="button"
                onClick={() => setCurrentStep(1)}
                className="px-4 py-2 text-xs font-bold text-muted-foreground hover:bg-muted rounded-[14px]"
              >
                بازگشت
              </button>
              <button
                type="button"
                disabled={selectedTables.length === 0}
                onClick={() => setCurrentStep(3)}
                className="px-6 py-2.5 rounded-[18px] bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-black transition flex items-center gap-2 disabled:opacity-50 shadow-xs"
              >
                <span>مرحله بعد: فشرده‌سازی و تایید</span>
                <ArrowRight className="w-4 h-4 rotate-180" />
              </button>
            </div>
          </div>
        )}

        {/* STEP 3: Review & Compression */}
        {currentStep === 3 && (
          <div className="space-y-5 animate-in fade-in duration-150">
            {/* Compression Slider */}
            <div className="space-y-2">
              <div className="flex justify-between items-center text-xs">
                <label className="font-bold text-foreground">
                  سطح فشرده‌سازی Zstandard (سطح {compressionLevel} از ۹):
                </label>
                <span className="text-[11px] font-bold text-primary">
                  {compressionLevel <= 3
                    ? "سریع (توصیه‌شده)"
                    : compressionLevel <= 6
                    ? "تعادل سرعت و حجم"
                    : "حداکثر تراکم"}
                </span>
              </div>
              <input
                type="range"
                min={1}
                max={9}
                value={compressionLevel}
                onChange={(e) => setCompressionLevel(parseInt(e.target.value))}
                className="w-full accent-primary"
              />
              <div className="flex justify-between text-[10px] text-muted-foreground">
                <span>سطح ۱ (سریع‌ترین)</span>
                <span>سطح ۳ (استاندارد Zstd)</span>
                <span>سطح ۹ (بیشترین فشرده‌سازی)</span>
              </div>
            </div>

            {/* Summary Box */}
            <div className="p-4 rounded-[20px] bg-muted/40 border border-border/80 space-y-2 text-xs">
              <span className="font-bold text-foreground block">
                خلاصه مشخصات اسنپ‌شات جدید:
              </span>
              <div className="space-y-1 text-muted-foreground">
                <div className="flex justify-between">
                  <span>نوع اسنپ‌شات:</span>
                  <span className="font-bold text-foreground">
                    {backupType === "FULL" ? "کامل (Full)" : "تفاضلی (Differential)"}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>تعداد جداول گنجانده‌شده:</span>
                  <span className="font-bold text-foreground">{selectedTables.length} جدول</span>
                </div>
                <div className="flex justify-between">
                  <span>وضعیت وکتورهای AI:</span>
                  <span className="font-bold text-foreground">
                    {excludeVectorIndexes ? "حذف ایندکس‌های HNSW" : "شامل تمام بردارها"}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>ذخیره‌سازی و قفل داده:</span>
                  <span className="font-bold text-[#00c9a7]">S3 + WORM Lock فعال</span>
                </div>
              </div>
            </div>

            <div className="pt-2 flex items-center justify-between border-t border-border/60">
              <button
                type="button"
                onClick={() => setCurrentStep(2)}
                className="px-4 py-2 text-xs font-bold text-muted-foreground hover:bg-muted rounded-[14px]"
              >
                بازگشت
              </button>
              <button
                type="button"
                disabled={isRunning}
                onClick={handleLaunch}
                className="px-6 py-2.5 rounded-[18px] bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-black transition flex items-center gap-2 disabled:opacity-50 shadow-xs"
              >
                {isRunning ? (
                  <>
                    <RotateCcw className="w-4 h-4 animate-spin" />
                    <span>در حال ایجاد اسنپ‌شات...</span>
                  </>
                ) : (
                  <>
                    <Play className="w-4 h-4 fill-current" />
                    <span>شروع فرآیند پشتیبان‌گیری</span>
                  </>
                )}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
