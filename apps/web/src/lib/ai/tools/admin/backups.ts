import { tool } from "ai";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { coreApiFetch } from "@/lib/api";

const checkAdmin = async () => {
  const session = await auth();
  const role = session?.user?.role?.toUpperCase();
  if (!session?.user?.id || role !== "ADMIN") {
    throw new Error("Unauthorized: Admin access required");
  }
  return session;
};

/**
 * 1. Read Real-Time Backup Telemetry & RPO/RTO SLA Status
 */
export const readBackupTelemetry = tool({
  description:
    "دریافت وضعیت زنده سلامت پشتیبان‌گیری، شاخص RPO، پیش‌بینی RTO، وضعیت WAL و تطابق با استاندارد 3-2-1-1-0 از Core API",
  inputSchema: z.object({}),
  execute: async () => {
    await checkAdmin();
    try {
      return await coreApiFetch("/api/v1/admin/backups/telemetry");
    } catch (error: any) {
      return {
        success: false,
        error: error?.message || "خطا در دریافت تله‌متری پشتیبان‌گیری",
      };
    }
  },
});

/**
 * 2. List Recent Physical & Logical Backups
 */
export const readBackups = tool({
  description:
    "دریافت فهرست نسخه‌های پشتیبان واقعی ذخیره‌شده در PostgreSQL به همراه نوع، وضعیت، حجم فشرده، کلید S3 و چک‌سام SHA-256",
  inputSchema: z.object({
    type: z
      .enum(["ALL", "FULL", "DIFF", "INCR", "CUSTOM_SELECTIVE"])
      .default("ALL")
      .describe("فیلتر بر اساس نوع پشتیبان"),
    limit: z
      .number()
      .min(1)
      .max(50)
      .default(10)
      .describe("تعداد آیتم‌های بازگشتی"),
  }),
  execute: async ({ type, limit }) => {
    await checkAdmin();
    try {
      const data = await coreApiFetch<{
        success: boolean;
        backups: Array<Record<string, any>>;
        drills: Array<Record<string, any>>;
      }>("/api/v1/admin/backups");

      let backups = Array.isArray(data?.backups) ? data.backups : [];
      if (type !== "ALL") {
        backups = backups.filter((b) => b.type === type);
      }

      const sliced = backups.slice(0, limit);
      return {
        total: backups.length,
        count: sliced.length,
        backups: sliced,
      };
    } catch (error: any) {
      return {
        success: false,
        error: error?.message || "خطا در دریافت لیست پشتیبان‌ها",
      };
    }
  },
});

/**
 * 3. Read Categorized Database Tables Metadata
 */
export const readBackupTables = tool({
  description:
    "دریافت لیست دسته‌بندی‌شده جداول پایگاه‌داده PostgreSQL به همراه آمار واقعی سطرها و حجم جداول",
  inputSchema: z.object({
    category: z
      .enum([
        "ALL",
        "IDENTITY",
        "CURRICULUM",
        "EXAMS",
        "FINANCE",
        "AI_VECTOR",
        "MEDIA",
        "AUDITING",
      ])
      .default("ALL"),
  }),
  execute: async ({ category }) => {
    await checkAdmin();
    try {
      const data = await coreApiFetch<{
        categories: Array<{
          category: string;
          labelFa: string;
          tables: Array<Record<string, any>>;
        }>;
      }>("/api/v1/admin/backups/tables");

      let categories = Array.isArray(data?.categories) ? data.categories : [];
      if (category !== "ALL") {
        categories = categories.filter((c) => c.category === category);
      }
      const tables = categories.flatMap((c) =>
        (c.tables || []).map((t) => ({
          ...t,
          category: c.category,
          categoryLabelFa: c.labelFa,
        }))
      );

      return {
        total: tables.length,
        count: tables.length,
        categories,
        tables,
      };
    } catch (error: any) {
      return {
        success: false,
        error: error?.message || "خطا در دریافت اطلاعات جداول",
      };
    }
  },
});

/**
 * 4. Trigger Physical Database Backup
 */
export const triggerBackup = tool({
  description:
    "شروع فرآیند واقعی پشتیبان‌گیری فیزیکی (pg_dump + gzip + S3/MinIO) و ثبت عملیات در PostgreSQL",
  inputSchema: z.object({
    type: z.enum(["FULL", "DIFF", "INCR"]).default("FULL"),
    tablesIncluded: z
      .array(z.string())
      .default(["*"])
      .describe("لیست جداول یا ['*'] برای تمام جداول"),
    note: z.string().optional().describe("توضیحات اختیاری عملیات"),
  }),
  execute: async ({ type, tablesIncluded, note }) => {
    await checkAdmin();
    try {
      return await coreApiFetch("/api/v1/admin/backups", {
        method: "POST",
        body: JSON.stringify({
          type,
          tablesIncluded,
          note,
        }),
      });
    } catch (error: any) {
      return {
        success: false,
        error: error?.message || "خطا در ثبت عملیات پشتیبان‌گیری",
      };
    }
  },
});

/**
 * 5. Execute Pre-Flight Diagnostic Check & Custom Selective Backup
 */
export const runCustomBackupCheck = tool({
  description:
    "اجرای تست پیش‌پرواز واقعی (Pre-flight) و صف‌گذاری عملیات پشتیبان‌گیری سفارشی برای جداول منتخب",
  inputSchema: z.object({
    includedTables: z.array(z.string()).min(1, "حداقل یک جدول باید انتخاب شود"),
    excludeVectorIndexes: z.boolean().default(true),
    compressionLevel: z.number().min(1).max(9).default(6),
    includeRawMasters: z.boolean().default(false),
    includeHlsSegments: z.boolean().default(false),
    includeExamSubmissions: z.boolean().default(true),
    includeAvatars: z.boolean().default(true),
  }),
  execute: async (opts) => {
    await checkAdmin();
    try {
      return await coreApiFetch("/api/v1/admin/backups/custom-check", {
        method: "POST",
        body: JSON.stringify({
          scope: "SELECTIVE",
          includedTables: opts.includedTables,
          excludedTables: [],
          excludeVectorIndexes: opts.excludeVectorIndexes,
          mediaPaths: {
            includeRawMasters: opts.includeRawMasters,
            includeHlsSegments: opts.includeHlsSegments,
            includeExamSubmissions: opts.includeExamSubmissions,
            includeAvatars: opts.includeAvatars,
          },
          compressionLevel: opts.compressionLevel,
          runPreflightCheck: true,
        }),
      });
    } catch (error: any) {
      return {
        success: false,
        error: error?.message || "خطا در اجرای پشتیبان‌گیری سفارشی",
      };
    }
  },
});

/**
 * 6. Trigger Automated Disaster Recovery (DR) Drill
 */
export const runDrDrill = tool({
  description:
    "اجرای مانور راستی‌آزمایی بازیابی بحران (DR Drill) با بررسی وجود فیزیکی آخرین فایل پشتیبان در S3/MinIO و سلامت پایگاه‌داده",
  inputSchema: z.object({
    drillType: z
      .enum(["SYNTHETIC_RESTORE", "KEY_CONTINUITY", "TABLE_DROP_PITR"])
      .default("SYNTHETIC_RESTORE"),
  }),
  execute: async ({ drillType }) => {
    await checkAdmin();
    try {
      return await coreApiFetch("/api/v1/admin/backups/dr-drill", {
        method: "POST",
        body: JSON.stringify({ drillType }),
      });
    } catch (error: any) {
      return {
        success: false,
        error: error?.message || "خطا در اجرای مانور DR Drill",
      };
    }
  },
});
