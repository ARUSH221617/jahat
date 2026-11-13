import {
  TableCategory,
  TableMetadata,
  BackupTelemetry,
  BackupJob,
  DRDrillResult,
  PreflightCheckResult,
} from "@/types/backups";

export const PRISMA_TABLES_METADATA: TableMetadata[] = [
  // Identity & Auth
  {
    name: "User",
    category: TableCategory.IDENTITY,
    displayNameFa: "کاربران (پروفایل و احراز هویت)",
    estimatedRows: 42800,
    sizeBytes: 38 * 1024 * 1024,
    hasVectorExtension: false,
    isPiiSensitive: true,
    descriptionFa: "اطلاعات هویتی فراگیران، اساتید، نقش‌ها و شماره‌های تماس",
  },
  {
    name: "Device",
    category: TableCategory.IDENTITY,
    displayNameFa: "دستگاه‌های متصل",
    estimatedRows: 51200,
    sizeBytes: 12 * 1024 * 1024,
    hasVectorExtension: false,
    isPiiSensitive: false,
    descriptionFa: "مشخصات سخت‌افزاری و اثرانگشت مرورگر دستگاه‌های کاربران",
  },
  {
    name: "DeviceSession",
    category: TableCategory.IDENTITY,
    displayNameFa: "نشست‌های فعال (Sessions)",
    estimatedRows: 24500,
    sizeBytes: 8 * 1024 * 1024,
    hasVectorExtension: false,
    isPiiSensitive: true,
    descriptionFa: "توکن‌های فعال نشست و تاریخچه ورودهای اخیر",
  },
  {
    name: "PushSubscription",
    category: TableCategory.IDENTITY,
    displayNameFa: "اشتراک‌های وب‌پوش",
    estimatedRows: 19800,
    sizeBytes: 5 * 1024 * 1024,
    hasVectorExtension: false,
    isPiiSensitive: false,
    descriptionFa: "کلیدهای VAPID و آدرس‌های ارسال اعلان لحظه‌ای",
  },
  {
    name: "Otp",
    category: TableCategory.IDENTITY,
    displayNameFa: "کدهای احراز یک‌بارمصرف",
    estimatedRows: 3400,
    sizeBytes: 1 * 1024 * 1024,
    hasVectorExtension: false,
    isPiiSensitive: true,
    descriptionFa: "کدهای پیامکی منقضی‌شونده برای ورود امن",
  },

  // Curriculum & Progress
  {
    name: "Course",
    category: TableCategory.CURRICULUM,
    displayNameFa: "دوره‌های آموزشی",
    estimatedRows: 185,
    sizeBytes: 4 * 1024 * 1024,
    hasVectorExtension: false,
    isPiiSensitive: false,
    descriptionFa: "سرفصل‌ها، پیش‌نیازها و شناسنامه جامع دوره‌ها",
  },
  {
    name: "CourseChapter",
    category: TableCategory.CURRICULUM,
    displayNameFa: "فصل‌های آموزشی",
    estimatedRows: 840,
    sizeBytes: 6 * 1024 * 1024,
    hasVectorExtension: false,
    isPiiSensitive: false,
    descriptionFa: "تقسیم‌بندی موضوعی و ماژول‌های هر دوره",
  },
  {
    name: "CourseLesson",
    category: TableCategory.CURRICULUM,
    displayNameFa: "درس‌ها و جلسات",
    estimatedRows: 4200,
    sizeBytes: 24 * 1024 * 1024,
    hasVectorExtension: false,
    isPiiSensitive: false,
    descriptionFa: "متن دروس، ویدیوپلیر تعاملی و محتوای چندرسانه‌ای",
  },
  {
    name: "Roadmap",
    category: TableCategory.CURRICULUM,
    displayNameFa: "نقشه‌های راه (Roadmaps)",
    estimatedRows: 45,
    sizeBytes: 2 * 1024 * 1024,
    hasVectorExtension: false,
    isPiiSensitive: false,
    descriptionFa: "مسیرهای هدایت شغلی و تحصیلی پلتفرم جهت",
  },
  {
    name: "RoadmapNode",
    category: TableCategory.CURRICULUM,
    displayNameFa: "گره‌های نقشه راه",
    estimatedRows: 620,
    sizeBytes: 3 * 1024 * 1024,
    hasVectorExtension: false,
    isPiiSensitive: false,
    descriptionFa: "ایستگاه‌های یادگیری و پیوندهای گراف مهارتی",
  },
  {
    name: "LessonProgress",
    category: TableCategory.CURRICULUM,
    displayNameFa: "پیشرفت فراگیران در دروس",
    estimatedRows: 340000,
    sizeBytes: 95 * 1024 * 1024,
    hasVectorExtension: false,
    isPiiSensitive: false,
    descriptionFa: "درصد مشاهده ویدیوها و زمان سپری‌شده توسط هر کاربر",
  },

  // Exams & Submissions
  {
    name: "Exam",
    category: TableCategory.EXAMS,
    displayNameFa: "آزمون‌ها و کوییزها",
    estimatedRows: 320,
    sizeBytes: 8 * 1024 * 1024,
    hasVectorExtension: false,
    isPiiSensitive: false,
    descriptionFa: "آزمون‌های مرحله‌ای، جامع، و نبردهای چالشی (Boss Battle)",
  },
  {
    name: "ExamQuestion",
    category: TableCategory.EXAMS,
    displayNameFa: "بانک سوالات آزمون",
    estimatedRows: 12500,
    sizeBytes: 42 * 1024 * 1024,
    hasVectorExtension: false,
    isPiiSensitive: false,
    descriptionFa: "سوالات چندگزینه‌ای، تشریحی و پاسخ‌های تشریحی فرمول‌دار",
  },
  {
    name: "ExamSubmission",
    category: TableCategory.EXAMS,
    displayNameFa: "پاسخ‌برگ‌ها و کارنامه‌ها",
    estimatedRows: 86000,
    sizeBytes: 110 * 1024 * 1024,
    hasVectorExtension: false,
    isPiiSensitive: true,
    descriptionFa: "پاسخ‌های ثبت‌شده دانش‌آموزان و نمرات محاسبه‌شده",
  },
  {
    name: "UserInVideoAnswer",
    category: TableCategory.EXAMS,
    displayNameFa: "پاسخ‌های کوییزهای تعاملی حین ویدیو",
    estimatedRows: 145000,
    sizeBytes: 52 * 1024 * 1024,
    hasVectorExtension: false,
    isPiiSensitive: false,
    descriptionFa: "پاسخ‌های درجا به نقاط توقف ویدیو در ثانیه‌های کلیدی",
  },

  // Finance & Orders
  {
    name: "Order",
    category: TableCategory.FINANCE,
    displayNameFa: "سفارشات",
    estimatedRows: 31000,
    sizeBytes: 28 * 1024 * 1024,
    hasVectorExtension: false,
    isPiiSensitive: true,
    descriptionFa: "سفارش‌های خرید دوره‌ها، کتب و بسته‌های اشتراکی",
  },
  {
    name: "OrderItem",
    category: TableCategory.FINANCE,
    displayNameFa: "اقلام سفارش",
    estimatedRows: 48000,
    sizeBytes: 18 * 1024 * 1024,
    hasVectorExtension: false,
    isPiiSensitive: false,
    descriptionFa: "آیتم‌های خریداری‌شده در فاکتورها",
  },
  {
    name: "Transaction",
    category: TableCategory.FINANCE,
    displayNameFa: "تراکنش‌های درگاه بانکی",
    estimatedRows: 39500,
    sizeBytes: 32 * 1024 * 1024,
    hasVectorExtension: false,
    isPiiSensitive: true,
    descriptionFa: "رسیدهای بانکی شاپرک، کدهای پیگیری و وضعیت پرداخت",
  },
  {
    name: "Coupon",
    category: TableCategory.FINANCE,
    displayNameFa: "کدهای تخفیف و پروموشن",
    estimatedRows: 180,
    sizeBytes: 1 * 1024 * 1024,
    hasVectorExtension: false,
    isPiiSensitive: false,
    descriptionFa: "کوپن‌های اعمال‌شده و محدودیت‌های استفاده",
  },

  // AI & Vector
  {
    name: "Document",
    category: TableCategory.AI_VECTOR,
    displayNameFa: "اسناد و بردارها (pgvector)",
    estimatedRows: 64000,
    sizeBytes: 680 * 1024 * 1024,
    hasVectorExtension: true,
    isPiiSensitive: false,
    descriptionFa: "چانک‌های متنی دوره‌ها با بردار امبدینگ ۱۵۳۶ بعدی و ایندکس HNSW",
  },
  {
    name: "Chat",
    category: TableCategory.AI_VECTOR,
    displayNameFa: "جلسات چت دستیار هوشمند",
    estimatedRows: 18200,
    sizeBytes: 14 * 1024 * 1024,
    hasVectorExtension: false,
    isPiiSensitive: true,
    descriptionFa: "روم‌های گفتگو با جهت‌یار و دستیار حل تمرین",
  },
  {
    name: "Message",
    category: TableCategory.AI_VECTOR,
    displayNameFa: "پیام‌های چت هوش مصنوعی",
    estimatedRows: 92000,
    sizeBytes: 76 * 1024 * 1024,
    hasVectorExtension: false,
    isPiiSensitive: true,
    descriptionFa: "متن پیام‌های کاربران و پاسخ‌های دستیار",
  },
  {
    name: "BrandMemory",
    category: TableCategory.AI_VECTOR,
    displayNameFa: "حافظه سازمانی برند (RAG)",
    estimatedRows: 1200,
    sizeBytes: 16 * 1024 * 1024,
    hasVectorExtension: true,
    isPiiSensitive: false,
    descriptionFa: "دانش پایه، دستورالعمل‌های لحن و مستندات تدریس",
  },

  // Media Assets
  {
    name: "MediaAsset",
    category: TableCategory.MEDIA,
    displayNameFa: "شناسنامه فایل‌های مدیا",
    estimatedRows: 14800,
    sizeBytes: 22 * 1024 * 1024,
    hasVectorExtension: false,
    isPiiSensitive: false,
    descriptionFa: "فراداده ویدیوهای خام، پلی‌لیست‌های HLS و اسناد پیوست",
  },
  {
    name: "MediaAction",
    category: TableCategory.MEDIA,
    displayNameFa: "درخواست‌های نظارتی فایل‌های رسانه",
    estimatedRows: 3800,
    sizeBytes: 4 * 1024 * 1024,
    hasVectorExtension: false,
    isPiiSensitive: false,
    descriptionFa: "درخواست‌های حذف یا تغییر نام فایل‌های S3 با گیت تایید",
  },
  {
    name: "VideoComment",
    category: TableCategory.MEDIA,
    displayNameFa: "نظرات و پرسش‌های زیر ویدیوها",
    estimatedRows: 28000,
    sizeBytes: 19 * 1024 * 1024,
    hasVectorExtension: false,
    isPiiSensitive: false,
    descriptionFa: "پرسش و پاسخ‌های دقیق زمان‌بندی‌شده روی فریم ویدیو",
  },

  // Auditing & Logs
  {
    name: "AuditLog",
    category: TableCategory.AUDITING,
    displayNameFa: "لاگ‌های امنیتی و رویدادها",
    estimatedRows: 420000,
    sizeBytes: 185 * 1024 * 1024,
    hasVectorExtension: false,
    isPiiSensitive: true,
    descriptionFa: "ردیابی تغییرات ادمین‌ها، تلاش‌های ورود و تغییر مجوزها",
  },
  {
    name: "Suggestion",
    category: TableCategory.AUDITING,
    displayNameFa: "پیشنهادات هوشمند محتوا",
    estimatedRows: 6400,
    sizeBytes: 7 * 1024 * 1024,
    hasVectorExtension: false,
    isPiiSensitive: false,
    descriptionFa: "پیشنهادات دوره‌ای برای بهبود محتوا و یادگیری فراگیر",
  },
  {
    name: "Notification",
    category: TableCategory.AUDITING,
    displayNameFa: "اعلان‌های سیستمی",
    estimatedRows: 78000,
    sizeBytes: 34 * 1024 * 1024,
    hasVectorExtension: false,
    isPiiSensitive: false,
    descriptionFa: "پیام‌های ارسالی به کاربران در رابطه با آزمون‌ها و دوره‌ها",
  },
  {
    name: "GenerationRun",
    category: TableCategory.AUDITING,
    displayNameFa: "تاریخچه اجرای هوش مصنوعی",
    estimatedRows: 15400,
    sizeBytes: 29 * 1024 * 1024,
    hasVectorExtension: false,
    isPiiSensitive: false,
    descriptionFa: "ثبت رویدادها، توکن‌ها و هزینه‌های ماژول‌های AI",
  },
];

export const INITIAL_TELEMETRY: BackupTelemetry = {
  currentRpoSeconds: 28, // 28 seconds RPO
  rpoStatus: "HEALTHY",
  lastWalArchivedAt: new Date(Date.now() - 28 * 1000).toISOString(),
  projectedRtoSeconds: 165, // ~2.75 minutes
  lastSuccessfulDrillAt: new Date(Date.now() - 6 * 3600 * 1000).toISOString(),
  compliance32110: {
    localNvme: true,
    standbyReplica: true,
    offsiteS3: true,
    immutableWorm: true,
    zeroErrorsDrill: true,
  },
  storageBreakdown: {
    relationalDbBytes: 524 * 1024 * 1024, // 524 MB
    vectorEmbeddingsBytes: 696 * 1024 * 1024, // 696 MB
    rawVideosBytes: 142 * 1024 * 1024 * 1024, // 142 GB
    hlsSegmentsBytes: 218 * 1024 * 1024 * 1024, // 218 GB
    examSubmissionsBytes: 110 * 1024 * 1024, // 110 MB
    totalBackupBytes: 361454 * 1024 * 1024, // ~361 GB
  },
};

export const INITIAL_BACKUP_JOBS: BackupJob[] = [
  {
    id: "bk-full-20261112-040000",
    type: "FULL",
    status: "COMPLETED",
    startedAt: "2026-11-12T04:00:00Z",
    completedAt: "2026-11-12T04:08:42Z",
    sizeBytes: 1350 * 1024 * 1024,
    compressedBytes: 382 * 1024 * 1024,
    compressionRatio: 3.53,
    tablesIncluded: ["*"],
    walStartLsn: "0/18A3BC40",
    walStopLsn: "0/19001D20",
    s3Key: "backups/prod/full/20261112-040000.tar.zst",
    checksum: "sha256:7f9b23b8893d5843a99e71f54cfadbb6d11a28a30d50d03b0c2e3f5a8c9b2011",
  },
  {
    id: "bk-diff-20261112-120000",
    type: "DIFF",
    status: "COMPLETED",
    startedAt: "2026-11-12T12:00:00Z",
    completedAt: "2026-11-12T12:02:15Z",
    sizeBytes: 195 * 1024 * 1024,
    compressedBytes: 52 * 1024 * 1024,
    compressionRatio: 3.75,
    tablesIncluded: ["*"],
    walStartLsn: "0/19001D20",
    walStopLsn: "0/19225F80",
    s3Key: "backups/prod/diff/20261112-120000.tar.zst",
    checksum: "sha256:12e9b8893d5843a99e71f54cfadbb6d11a28a30d50d03b0c2e3f5a8c9b222a",
  },
  {
    id: "bk-custom-20261112-181500",
    type: "CUSTOM_SELECTIVE",
    status: "COMPLETED",
    startedAt: "2026-11-12T18:15:00Z",
    completedAt: "2026-11-12T18:16:35Z",
    sizeBytes: 340 * 1024 * 1024,
    compressedBytes: 88 * 1024 * 1024,
    compressionRatio: 3.86,
    tablesIncluded: ["User", "Course", "CourseChapter", "CourseLesson", "Exam", "ExamQuestion", "ExamSubmission"],
    walStartLsn: "0/19225F80",
    walStopLsn: "0/19448C10",
    s3Key: "backups/prod/selective/20261112-181500-academics.tar.zst",
    checksum: "sha256:c4a93b8893d5843a99e71f54cfadbb6d11a28a30d50d03b0c2e3f5a8c9b333c",
  },
  {
    id: "bk-diff-20261112-200000",
    type: "DIFF",
    status: "COMPLETED",
    startedAt: "2026-11-12T20:00:00Z",
    completedAt: "2026-11-12T20:01:48Z",
    sizeBytes: 145 * 1024 * 1024,
    compressedBytes: 39 * 1024 * 1024,
    compressionRatio: 3.71,
    tablesIncluded: ["*"],
    walStartLsn: "0/19448C10",
    walStopLsn: "0/195F9E00",
    s3Key: "backups/prod/diff/20261112-200000.tar.zst",
    checksum: "sha256:88fb3b8893d5843a99e71f54cfadbb6d11a28a30d50d03b0c2e3f5a8c9b444d",
  },
];

export const INITIAL_DRILL_RESULTS: DRDrillResult[] = [
  {
    drillId: "drill-20261112-0600",
    executedAt: "2026-11-12T06:00:00Z",
    drillType: "SYNTHETIC_RESTORE",
    status: "PASSED",
    rtoDurationSeconds: 42,
    assertionsPassed: 4,
    totalAssertions: 4,
    verifiedCounts: {
      users: 42800,
      courses: 185,
      exams: 320,
      pgvectorSimilarityTest: true,
    },
    logs: [
      "[06:00:01] INFO  Starting ephemeral Postgres 16 container on bridge network sandbox-dr-net...",
      "[06:00:04] INFO  Fetching base snapshot bk-full-20261112-040000 from S3 target...",
      "[06:00:15] INFO  Unpacking Zstandard archive with multi-threaded decompressor (ratio: 3.53x)...",
      "[06:00:23] INFO  Replaying WAL logs from LSN 0/18A3BC40 to 0/19001D20...",
      "[06:00:31] INFO  Applying recovery target timeline 1; database cluster initialized.",
      "[06:00:33] TEST  Assertion 1/4: Verifying 'User' count... Found 42,800 records (PASS)",
      "[06:00:34] TEST  Assertion 2/4: Verifying 'Course' count... Found 185 records (PASS)",
      "[06:00:35] TEST  Assertion 3/4: Verifying 'Exam' count... Found 320 records (PASS)",
      "[06:00:37] TEST  Assertion 4/4: Executing pgvector cosine distance query (ORDER BY embedding <=> '[0.012, -0.043,...]' LIMIT 5)... PASS",
      "[06:00:41] INFO  Ephemeral container destroyed. Clean exit code 0.",
      "[06:00:42] SUCSS Disaster Recovery drill PASSED in 42 seconds. Certificate issued.",
    ],
    certificateUrl: "/api/admin/backups/dr-drill/certificates/drill-20261112-0600.pdf",
    hashVerification: "SHA256:9A8F-4C2E-88D1-B410-E732-C05F",
  },
];

export const INITIAL_PREFLIGHT: PreflightCheckResult = {
  diskFreeBytes: 134 * 1024 * 1024 * 1024, // 134 GB NVMe free
  diskRequiredBytes: 12 * 1024 * 1024 * 1024, // 12 GB required
  diskSpaceCheck: "PASS",
  walBacklogSegments: 0,
  walQueueCheck: "PASS",
  s3Connectivity: true,
  s3WriteCheck: "PASS",
  pgvectorExtensionVersion: "0.8.0 (HNSW 16-dimensional SIMD enabled)",
  overallStatus: "READY",
  message: "تمامی آزمون‌های پیش‌پرواز با موفقیت پاس شدند. سیستم در وضعیت بهینه برای اجرای پشتیبان‌گیری انتخابی است.",
};

export function getBackupJobs(): BackupJob[] {
  return INITIAL_BACKUP_JOBS;
}

export function addBackupJob(job: BackupJob): BackupJob {
  INITIAL_BACKUP_JOBS.unshift(job);
  return job;
}

export function getDrillResults(): DRDrillResult[] {
  return INITIAL_DRILL_RESULTS;
}

export function addDrillResult(result: DRDrillResult): DRDrillResult {
  INITIAL_DRILL_RESULTS.unshift(result);
  return result;
}
