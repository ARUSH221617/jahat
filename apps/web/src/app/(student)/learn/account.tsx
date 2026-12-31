import Link from "next/link";
import {
  ChevronLeft,
  Laptop,
  MessagesSquare,
  ReceiptText,
  Settings,
  Sparkles,
  UserRound,
} from "lucide-react";
import { db } from "@/lib/db";
import { guestRegex } from "@/lib/constants";
import { game, student } from "./data";
import {
  StudentProfileClient,
  type ProfileAchievementItem,
  type ProfileLeaderboardEntry,
} from "./profile-client";
import {
  AiSettingsForm,
  CacheAndLogoutActions,
  ChatSettingsForm,
  EditProfileForm,
  GeneralSettingsForm,
  PhoneChangeCard,
} from "./settings-forms";
import "./account.css";
import "./profile.css";

const DEFAULT_ACHIEVEMENTS: Omit<ProfileAchievementItem, "isUnlocked" | "unlockedAt">[] = [
  {
    id: "FIRST_EXAM",
    title: "اولین آزمون",
    description: "شرکت در اولین آزمون و ثبت نمره اولیه در سامانه جهت",
    icon: "quiz_rounded",
    color: "#3B82F6",
    xpReward: 50,
    gemsReward: 5,
  },
  {
    id: "STREAK_7_DAYS",
    title: "استمرار طلایی",
    description: "۷ روز مطالعه مداوم و حفظ استمرار یادگیری روزانه",
    icon: "local_fire_department_rounded",
    color: "#F97316",
    xpReward: 100,
    gemsReward: 10,
  },
  {
    id: "BOSS_SLAYER",
    title: "شکارچی غول",
    description: "شکست دادن اولین غول مرحله و پیروزی در باس‌بتل درسی",
    icon: "shield_rounded",
    color: "#8B5CF6",
    xpReward: 150,
    gemsReward: 15,
  },
  {
    id: "FAST_LEARNER",
    title: "یادگیرنده سریع",
    description: "پایان موفق ۵ درس در مسیر آموزشی جهش تحصیلی",
    icon: "bolt_rounded",
    color: "#EAB308",
    xpReward: 75,
    gemsReward: 5,
  },
  {
    id: "BOOKWORM",
    title: "کتاب‌خوان",
    description: "ثبت بیش از ۱۰ ساعت زمان مفید مطالعه در سامانه",
    icon: "auto_stories_rounded",
    color: "#10B981",
    xpReward: 120,
    gemsReward: 10,
  },
  {
    id: "TOP_RANK",
    title: "رتبه برتر",
    description: "قرار گرفتن در میان ۵ نفر برتر جدول امتیازات هفتگی",
    icon: "emoji_events_rounded",
    color: "#FFB703",
    xpReward: 200,
    gemsReward: 20,
  },
  {
    id: "PERFECT_SCORE",
    title: "نمره کامل",
    description: "کسب نمره ۱۰۰٪ و پاسخ درست به تمام سوالات یک آزمون",
    icon: "star_rounded",
    color: "#EC4899",
    xpReward: 100,
    gemsReward: 10,
  },
  {
    id: "STREAK_30_DAYS",
    title: "قهرمان استمرار",
    description: "یک ماه (۳۰ روز) مطالعه روزانه پیوسته و بدون وقفه",
    icon: "military_tech_rounded",
    color: "#6366F1",
    xpReward: 300,
    gemsReward: 30,
  },
];

export async function Account({ page }: { page: string }) {
  const { id, name, mobile, prefs } = await student();
  const userMedia = await db.user.findUnique({
    where: { id },
    select: { avatar: true },
  });
  const avatar = userMedia?.avatar ?? null;

  if (page === "profile") {
    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    const [gamification, progressRows, submissions, allPetRows] =
      await Promise.all([
        game().catch(() => null),
        db.lessonProgress.findMany({
          where: { userId: id },
          select: {
            currentTime: true,
            completed: true,
          },
        }),
        db.examSubmission.findMany({
          where: { userId: id },
          select: {
            totalScore: true,
            status: true,
            submittedAt: true,
            bossDefeated: true,
          },
        }),
        db.petState.findMany({
          where: { currentXp: { gt: 0 } },
          orderBy: [{ currentXp: "desc" }, { streakDays: "desc" }],
          take: 50,
          select: {
            userId: true,
            currentXp: true,
            streakDays: true,
            lastActiveDate: true,
            updatedAt: true,
            user: {
              select: {
                id: true,
                name: true,
                avatar: true,
                mobile: true,
              },
            },
          },
        }),
      ]);

    // Compute real learning statistics
    const completedLessonsDb = progressRows.filter((p) => p.completed).length;
    const totalStudySeconds = progressRows.reduce(
      (sum, row) => sum + Math.max(0, row.currentTime || 0),
      0,
    );
    const studyTimeMinutes = Math.floor(totalStudySeconds / 60);

    const finishedSubmissions = submissions.filter(
      (s) => s.submittedAt !== null || s.status !== "PENDING_REVIEW",
    );
    const completedTests = finishedSubmissions.length;
    const scoredSubmissions = finishedSubmissions.filter(
      (s) => typeof s.totalScore === "number" && s.totalScore >= 0,
    );
    const accuracy =
      scoredSubmissions.length > 0
        ? scoredSubmissions.reduce(
            (sum, s) => sum + Math.min(100, Math.max(0, s.totalScore)),
            0,
          ) / scoredSubmissions.length
        : 0;

    const totalXp = gamification?.totalXp ?? 0;
    const currentLevel = gamification?.currentLevel ?? 1;
    const streakDays = gamification?.streakDays ?? 0;
    const completedLessons =
      (gamification?.totalCompletedLessons ?? 0) > 0
        ? gamification!.totalCompletedLessons!
        : completedLessonsDb;
    const defeatedBosses =
      gamification?.totalDefeatedBosses ??
      submissions.filter((s) => s.bossDefeated).length;

    // Resolve achievements from server catalog or fallback definitions
    const serverCatalog = gamification?.achievementCatalog ?? [];
    const unlockedSet = new Set(
      (gamification?.unlockedAchievements ?? []).map((code) =>
        code.toUpperCase().trim(),
      ),
    );
    const achievements: ProfileAchievementItem[] =
      serverCatalog.length > 0
        ? serverCatalog.map((item) => ({
            id: item.id || item.code,
            title: item.title,
            description: item.description,
            icon: item.icon,
            color: item.color || "#3B82F6",
            xpReward: item.xpReward ?? 50,
            gemsReward: item.gemsReward ?? 0,
            isUnlocked: item.isUnlocked,
            unlockedAt: item.unlockedAt ?? null,
          }))
        : DEFAULT_ACHIEVEMENTS.map((def) => {
            const isUnlocked =
              unlockedSet.has(def.id) ||
              (def.id === "FIRST_EXAM" &&
                (completedTests > 0 || completedLessons > 0)) ||
              (def.id === "STREAK_7_DAYS" && streakDays >= 7) ||
              (def.id === "BOSS_SLAYER" && defeatedBosses > 0) ||
              (def.id === "FAST_LEARNER" && completedLessons >= 5) ||
              (def.id === "BOOKWORM" && studyTimeMinutes >= 600) ||
              (def.id === "TOP_RANK" &&
                gamification?.rank != null &&
                gamification.rank <= 5) ||
              (def.id === "PERFECT_SCORE" && accuracy >= 99) ||
              (def.id === "STREAK_30_DAYS" && streakDays >= 30);
            return {
              ...def,
              isUnlocked,
              unlockedAt: null,
            };
          });

    // Build real leaderboards (excluding guest accounts)
    const eligibleRows = allPetRows.filter(
      (row) => row.user && !guestRegex.test(row.user.mobile),
    );
    const toEntries = (rows: typeof eligibleRows): ProfileLeaderboardEntry[] =>
      rows.slice(0, 20).map((row, idx) => ({
        id: row.userId,
        rank: idx + 1,
        name: row.user.name?.trim() || "دانش‌آموز جهت",
        avatar: row.user.avatar ?? null,
        xp: row.currentXp,
        streak: row.streakDays,
        isMe: row.userId === id,
      }));

    const allTimeLeaderboard = toEntries(eligibleRows);
    const weeklyLeaderboard = toEntries(
      eligibleRows.filter((row) => {
        const activeAt = row.lastActiveDate ?? row.updatedAt;
        return activeAt >= sevenDaysAgo;
      }),
    );

    const myRank =
      gamification?.rank ??
      (allTimeLeaderboard.find((entry) => entry.isMe)?.rank ?? null);

    return (
      <StudentProfileClient
        name={name ?? ""}
        mobile={mobile}
        grade={prefs.grade ?? ""}
        avatar={avatar}
        currentLevel={currentLevel}
        totalXp={totalXp}
        streakDays={streakDays}
        rank={myRank}
        stats={{
          completedLessons,
          studyTimeMinutes,
          completedTests,
          accuracy,
        }}
        achievements={achievements}
        weeklyLeaderboard={weeklyLeaderboard}
        allTimeLeaderboard={allTimeLeaderboard}
      />
    );
  }

  if (page === "profile/edit") {
    return (
      <div className="settings-page">
        <header className="settings-header">
          <div>
            <h1>ویرایش پروفایل</h1>
            <p className="settings-muted">
              تصویر، نام، پایه تحصیلی، هدف یادگیری و شماره موبایل خود را مدیریت کن.
            </p>
          </div>
          <Link href="/learn/settings" className="settings-back-link">
            <Settings size={18} aria-hidden="true" />
            بازگشت به تنظیمات
          </Link>
        </header>

        <EditProfileForm name={name} prefs={prefs} avatar={avatar} />
        <PhoneChangeCard currentMobile={mobile} />

        <nav className="settings-quick-links" aria-label="مسیرهای مرتبط">
          <Link href="/learn/profile" className="settings-link-card">
            <UserRound size={20} aria-hidden="true" />
            <div>
              <strong>پروفایل من</strong>
              <small>مشاهده وضعیت پیشرفت و دستاوردها</small>
            </div>
            <ChevronLeft size={18} aria-hidden="true" />
          </Link>
          <Link href="/dashboard/devices" className="settings-link-card">
            <Laptop size={20} aria-hidden="true" />
            <div>
              <strong>دستگاه‌ها و نشست‌ها</strong>
              <small>مشاهده و مدیریت دستگاه‌های متصل</small>
            </div>
            <ChevronLeft size={18} aria-hidden="true" />
          </Link>
        </nav>
      </div>
    );
  }

  if (page === "settings/chat") {
    return (
      <div className="settings-page">
        <header className="settings-header">
          <div>
            <h1>تنظیمات گفتگو</h1>
            <p className="settings-muted">
              حریم خصوصی، تأییدیه خواندن، همگام‌سازی و ظاهر پیام‌ها.
            </p>
          </div>
          <Link href="/learn/settings" className="settings-back-link">
            <Settings size={18} aria-hidden="true" />
            بازگشت به تنظیمات
          </Link>
        </header>

        <ChatSettingsForm prefs={prefs} />
      </div>
    );
  }

  if (page === "settings/ai") {
    return (
      <div className="settings-page">
        <header className="settings-header">
          <div>
            <h1>تنظیمات هوش مصنوعی</h1>
            <p className="settings-muted">
              مدیریت ورودی صوتی، زبان و سبک پاسخگویی در محیط وب.
            </p>
          </div>
          <Link href="/learn/settings" className="settings-back-link">
            <Settings size={18} aria-hidden="true" />
            بازگشت به تنظیمات
          </Link>
        </header>

        <AiSettingsForm prefs={prefs} />
      </div>
    );
  }

  // Default: Main Settings Hub (/learn/settings)
  return (
    <div className="settings-page">
      <header className="settings-header">
        <div>
          <h1>تنظیمات</h1>
          <p className="settings-muted">
            ظاهر، اعلان‌ها، حریم خصوصی گفتگو، هوش مصنوعی و امنیت حساب کاربری.
          </p>
        </div>
      </header>

      <section className="settings-card settings-profile-hero">
        <div className="settings-profile-summary">
          <div className="settings-avatar-frame" aria-hidden="true">
            {avatar ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={avatar}
                alt=""
                className="settings-avatar-img"
                width={68}
                height={68}
              />
            ) : (
              <UserRound size={32} />
            )}
          </div>
          <div className="settings-profile-meta">
            <h2>{name || "کاربر جهت"}</h2>
            <p className="settings-muted">
              <bdi dir="ltr" className="settings-mono">
                {mobile}
              </bdi>
            </p>
            <small className="settings-muted">
              {[prefs.grade, prefs.goal].filter(Boolean).join(" • ") ||
                "پایه و هدف یادگیری هنوز ثبت نشده است."}
            </small>
          </div>
        </div>
        <Link href="/learn/profile/edit" className="cta settings-edit-cta">
          ویرایش اطلاعات
        </Link>
      </section>

      <GeneralSettingsForm prefs={prefs} />

      <section className="settings-card">
        <div className="settings-card-head">
          <h2>ارتباط و امنیت</h2>
          <p className="settings-muted">
            دسترسی سریع به تنظیمات گفتگو، هوش مصنوعی، نشست‌ها و سفارش‌ها.
          </p>
        </div>
        <nav className="settings-link-list" aria-label="بخش‌های ارتباط و امنیت">
          <Link href="/learn/settings/chat" className="settings-link-card">
            <MessagesSquare size={20} aria-hidden="true" />
            <div>
              <strong>تنظیمات گفتگو</strong>
              <small>حریم خصوصی، تأییدیه خواندن و اعلان‌های پیام</small>
            </div>
            <ChevronLeft size={18} aria-hidden="true" />
          </Link>
          <Link href="/learn/settings/ai" className="settings-link-card">
            <Sparkles size={20} aria-hidden="true" />
            <div>
              <strong>تنظیمات هوش مصنوعی</strong>
              <small>ورودی صوتی، زبان و سبک پاسخگویی</small>
            </div>
            <ChevronLeft size={18} aria-hidden="true" />
          </Link>
          <Link href="/dashboard/devices" className="settings-link-card">
            <Laptop size={20} aria-hidden="true" />
            <div>
              <strong>دستگاه‌ها و نشست‌های فعال</strong>
              <small>تا ۳ دستگاه مجاز و ۲ نشست هم‌زمان</small>
            </div>
            <ChevronLeft size={18} aria-hidden="true" />
          </Link>
          <Link href="/dashboard/orders" className="settings-link-card">
            <ReceiptText size={20} aria-hidden="true" />
            <div>
              <strong>سفارش‌ها و رسیدها</strong>
              <small>سوابق خرید دوره‌ها و فاکتورها</small>
            </div>
            <ChevronLeft size={18} aria-hidden="true" />
          </Link>
        </nav>
      </section>

      <CacheAndLogoutActions />
    </div>
  );
}
