"use client";

import { useEffect, useRef, useState, type ChangeEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Award,
  BookOpen,
  Check,
  CheckCircle2,
  ClipboardList,
  Clock,
  Diamond,
  Flame,
  GraduationCap,
  Heart,
  ImagePlus,
  Lock,
  Pencil,
  Brain,
  Rocket,
  Settings,
  Shield,
  Star,
  Timer,
  TrendingUp,
  Trophy,
  UserRound,
  X,
  Zap,
  AlertCircle,
} from "lucide-react";

const faNumbers = new Intl.NumberFormat("fa-IR");
const toFa = (value: number | string) => {
  if (typeof value === "number") return faNumbers.format(value);
  return value.replace(/\d/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[Number(d)] ?? d);
};

function maskAndFormatMobile(input: string): string {
  const trimmed = input.trim();
  if (trimmed.length >= 11) {
    return toFa(
      `${trimmed.slice(0, 4)}***${trimmed.slice(trimmed.length - 4)}`,
    );
  }
  return toFa(trimmed);
}

function formatStudyTime(minutes: number): string {
  if (minutes <= 0) return "۰ دقیقه";
  if (minutes < 60) return `${toFa(minutes)} دقیقه`;
  const hours = Math.floor(minutes / 60);
  const remaining = minutes % 60;
  if (remaining === 0) return `${toFa(hours)} ساعت`;
  return `${toFa(hours)} ساعت و ${toFa(remaining)} د`;
}

export interface ProfileAchievementItem {
  id: string;
  title: string;
  description: string;
  icon: string;
  color: string;
  xpReward: number;
  gemsReward: number;
  isUnlocked: boolean;
  unlockedAt: string | null;
}

export interface ProfileLeaderboardEntry {
  id: string;
  rank: number;
  name: string;
  avatar: string | null;
  xp: number;
  streak: number;
  isMe: boolean;
}

export interface ProfileStatsData {
  completedLessons: number;
  studyTimeMinutes: number;
  completedTests: number;
  accuracy: number;
}

export interface StudentProfileClientProps {
  name: string;
  mobile: string;
  grade: string;
  avatar: string | null;
  currentLevel: number;
  totalXp: number;
  streakDays: number;
  rank: number | null;
  stats: ProfileStatsData;
  achievements: ProfileAchievementItem[];
  weeklyLeaderboard: ProfileLeaderboardEntry[];
  allTimeLeaderboard: ProfileLeaderboardEntry[];
}

function AchievementGlyph({
  icon,
  size = 28,
}: {
  icon: string;
  size?: number;
}) {
  switch (icon) {
    case "quiz_rounded":
      return <ClipboardList size={size} aria-hidden="true" />;
    case "local_fire_department_rounded":
      return <Flame size={size} aria-hidden="true" />;
    case "shield_rounded":
      return <Shield size={size} aria-hidden="true" />;
    case "bolt_rounded":
      return <Zap size={size} aria-hidden="true" />;
    case "auto_stories_rounded":
      return <BookOpen size={size} aria-hidden="true" />;
    case "emoji_events_rounded":
      return <Trophy size={size} aria-hidden="true" />;
    case "star_rounded":
      return <Star size={size} aria-hidden="true" />;
    case "military_tech_rounded":
      return <Award size={size} aria-hidden="true" />;
    case "workspace_premium_rounded":
      return <Award size={size} aria-hidden="true" />;
    case "psychology_rounded":
      return <Brain size={size} aria-hidden="true" />;
    case "rocket_launch_rounded":
      return <Rocket size={size} aria-hidden="true" />;
    case "diamond_rounded":
      return <Diamond size={size} aria-hidden="true" />;
    case "school_rounded":
      return <GraduationCap size={size} aria-hidden="true" />;
    case "timer_rounded":
      return <Timer size={size} aria-hidden="true" />;
    case "favorite_rounded":
      return <Heart size={size} aria-hidden="true" />;
    default:
      return <Trophy size={size} aria-hidden="true" />;
  }
}

function isImageUrl(value: string): boolean {
  return (
    value.startsWith("http://") ||
    value.startsWith("https://") ||
    value.startsWith("data:image/") ||
    value.startsWith("/")
  );
}

const ALLOWED_AVATAR_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
]);
const MAX_AVATAR_BYTES = 10 * 1024 * 1024;

export function StudentProfileClient({
  name,
  mobile,
  grade,
  avatar: initialAvatar,
  currentLevel,
  totalXp,
  streakDays,
  rank,
  stats,
  achievements,
  weeklyLeaderboard,
  allTimeLeaderboard,
}: StudentProfileClientProps) {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [avatar, setAvatar] = useState<string | null>(initialAvatar);
  const [avatarError, setAvatarError] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [toast, setToast] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const [editSheetOpen, setEditSheetOpen] = useState(false);
  const [selectedAchievement, setSelectedAchievement] =
    useState<ProfileAchievementItem | null>(null);
  const [leaderboardPeriod, setLeaderboardPeriod] = useState<
    "weekly" | "all_time"
  >("weekly");

  useEffect(() => {
    setAvatar(initialAvatar);
    setAvatarError(false);
  }, [initialAvatar]);

  useEffect(() => {
    if (!toast) return;
    const id = window.setTimeout(() => setToast(null), 4000);
    return () => window.clearTimeout(id);
  }, [toast]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      if (selectedAchievement) setSelectedAchievement(null);
      else if (editSheetOpen) setEditSheetOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [editSheetOpen, selectedAchievement]);

  const handleFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    if (!ALLOWED_AVATAR_TYPES.has(file.type.toLowerCase())) {
      setToast({
        type: "error",
        text: "فقط تصاویر JPEG، PNG یا WebP مجاز هستند.",
      });
      return;
    }
    if (file.size > MAX_AVATAR_BYTES) {
      setToast({
        type: "error",
        text: "حجم تصویر نباید بیشتر از ۱۰ مگابایت باشد.",
      });
      return;
    }

    setEditSheetOpen(false);
    setIsUploading(true);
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
          presignData?.error || "آپلود تصویر ناموفق بود. لطفاً دوباره تلاش کنید.",
        );
      }

      const putRes = await fetch(presignData.uploadUrl, {
        method: "PUT",
        headers: { "Content-Type": file.type },
        body: file,
      });
      if (!putRes.ok) {
        throw new Error("ارسال فایل تصویر ناموفق بود.");
      }

      const saveRes = await fetch("/api/user/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ avatar: presignData.fileUrl }),
      });
      const saveData = await saveRes.json();
      if (!saveRes.ok) {
        throw new Error(
          saveData?.error || "به‌روزرسانی تصویر پروفایل ناموفق بود.",
        );
      }

      setAvatar(presignData.fileUrl);
      setAvatarError(false);
      setToast({
        type: "success",
        text: "تصویر پروفایل با موفقیت به‌روزرسانی شد",
      });
      router.refresh();
    } catch (err) {
      setToast({
        type: "error",
        text:
          err instanceof Error
            ? err.message
            : "آپلود تصویر ناموفق بود. لطفاً دوباره تلاش کنید.",
      });
    } finally {
      setIsUploading(false);
    }
  };

  const displayName = name.trim() || "نام کاربر";
  const initialLetter = displayName.slice(0, 1).toUpperCase() || "U";
  const displayGrade = grade.trim() || "تعیین نشده";
  const unlockedCount = achievements.filter((a) => a.isUnlocked).length;
  const leaderboardEntries =
    leaderboardPeriod === "weekly" ? weeklyLeaderboard : allTimeLeaderboard;
  const podiumOrder =
    leaderboardEntries.length >= 3
      ? [
          {
            entry: leaderboardEntries[1],
            color: "#94a3b8",
            height: 86,
          },
          {
            entry: leaderboardEntries[0],
            color: "#f59e0b",
            height: 112,
          },
          {
            entry: leaderboardEntries[2],
            color: "#d97706",
            height: 68,
          },
        ]
      : null;

  const statCards = [
    {
      key: "lessons",
      label: "درس‌های تکمیل‌شده",
      value: `${toFa(stats.completedLessons)} درس`,
      subValue: "آموزش‌های دیده‌شده",
      color: "#10b981",
      Icon: BookOpen,
    },
    {
      key: "time",
      label: "زمان مطالعه",
      value: formatStudyTime(stats.studyTimeMinutes),
      subValue: "کل زمان یادگیری",
      color: "#06b6d4",
      Icon: Clock,
    },
    {
      key: "exams",
      label: "آزمون‌ها",
      value: `${toFa(stats.completedTests)} آزمون`,
      subValue: "تکمیل‌شده",
      color: "#8b5cf6",
      Icon: ClipboardList,
    },
    {
      key: "accuracy",
      label: "دقت پاسخ‌ها",
      value: `${toFa(Math.round(stats.accuracy))}٪`,
      subValue: "میانگین نمرات",
      color: "#3b82f6",
      Icon: TrendingUp,
    },
  ];

  const periodTabs: { id: "weekly" | "all_time"; label: string }[] = [
    { id: "weekly", label: "هفتگی" },
    { id: "all_time", label: "کل دوره" },
  ];

  return (
    <div className="jp-profile">
      {/* Hidden file input for quick avatar upload */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="jp-sr-only"
        onChange={handleFileChange}
        aria-label="انتخاب تصویر پروفایل"
      />

      {/* Toast notification */}
      {toast ? (
        <div
          className={`jp-toast ${toast.type === "success" ? "is-success" : "is-error"}`}
          role="status"
          aria-live="polite"
        >
          {toast.type === "success" ? (
            <CheckCircle2 size={18} aria-hidden="true" />
          ) : (
            <AlertCircle size={18} aria-hidden="true" />
          )}
          <span>{toast.text}</span>
        </div>
      ) : null}

      {/* SECTION 1: INFO (Avatar overlapping tactile header card + badges row) */}
      <div className="jp-hero-wrap">
        <div className="jp-header-stack">
          <div className="jp-avatar-slot">
            <div className="jp-avatar-ring">
              {avatar && !avatarError ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={avatar}
                  alt={displayName}
                  className="jp-avatar-img"
                  width={100}
                  height={100}
                  onError={() => setAvatarError(true)}
                />
              ) : (
                <div className="jp-avatar-fallback" aria-hidden="true">
                  {initialLetter}
                </div>
              )}
            </div>

            <button
              type="button"
              className="jp-avatar-edit-btn"
              onClick={() => setEditSheetOpen(true)}
              disabled={isUploading}
              aria-label="ویرایش تصویر و اطلاعات پروفایل"
              title="ویرایش پروفایل"
            >
              {isUploading ? (
                <span className="jp-btn-spinner" aria-hidden="true" />
              ) : (
                <Pencil size={14} aria-hidden="true" />
              )}
            </button>

            <span className="jp-avatar-star-badge" aria-hidden="true">
              <Star size={16} fill="currentColor" />
            </span>
          </div>

          <section className="jp-info-card-lip">
            <div className="jp-info-card">
              <h1 className="jp-user-name">{displayName}</h1>
              <span className="jp-grade-pill">{displayGrade}</span>
              {mobile.trim() ? (
                <div className="jp-mobile-text">
                  <bdi dir="ltr">{maskAndFormatMobile(mobile)}</bdi>
                </div>
              ) : null}
            </div>
          </section>
        </div>

        {/* Info Badges Row: Level, XP, Streak */}
        <div className="jp-info-badges" aria-label="نشان‌های وضعیت یادگیری">
          <div className="jp-badge-lip jp-badge-level">
            <span className="jp-badge">
              <Award size={16} aria-hidden="true" />
              <span>سطح {toFa(currentLevel)}</span>
            </span>
          </div>
          <div className="jp-badge-lip jp-badge-xp">
            <span className="jp-badge">
              <Star size={16} fill="currentColor" aria-hidden="true" />
              <bdi dir="ltr">{toFa(totalXp)} XP</bdi>
            </span>
          </div>
          <div className="jp-badge-lip jp-badge-streak">
            <span className="jp-badge">
              <Flame size={16} aria-hidden="true" />
              <span>{toFa(streakDays)} روز استمرار</span>
            </span>
          </div>
        </div>
      </div>

      {/* SECTION 2: QUICK STATS (4 on desktop, 2x2 on mobile) */}
      <section className="jp-stats-grid" aria-label="آمار یادگیری">
        {statCards.map(({ key, label, value, subValue, color, Icon }) => (
          <div key={key} className="jp-stat-lip">
            <div className="jp-stat-card">
              <span
                className="jp-stat-icon"
                style={
                  {
                    "--stat-color": color,
                  } as React.CSSProperties
                }
              >
                <Icon size={23} aria-hidden="true" />
              </span>
              <div className="jp-stat-copy">
                <span className="jp-stat-label">{label}</span>
                <strong className="jp-stat-value">{value}</strong>
                <small
                  className="jp-stat-sub"
                  style={{ color }}
                >
                  {subValue}
                </small>
              </div>
            </div>
          </div>
        ))}
      </section>

      {/* SECTION 3: ACHIEVEMENTS (Horizontal scroll slider of circular badges) */}
      <section className="jp-panel" aria-labelledby="jp-achievements-title">
        <div className="jp-panel-head">
          <div className="jp-panel-title-wrap">
            <span className="jp-panel-icon jp-panel-icon-amber">
              <Trophy size={20} aria-hidden="true" />
            </span>
            <h2 id="jp-achievements-title">دستاوردها</h2>
          </div>
          <span className="jp-count-pill">
            {toFa(unlockedCount)} از {toFa(achievements.length)} آزاد شده
          </span>
        </div>

        <div className="jp-achievements-track" role="list">
          {achievements.map((item) => {
            const hasUrl = isImageUrl(item.icon);
            return (
              <button
                key={item.id}
                type="button"
                role="listitem"
                className={`jp-ach-item ${item.isUnlocked ? "is-unlocked" : "is-locked"}`}
                onClick={() => setSelectedAchievement(item)}
                style={
                  {
                    "--ach-color": item.color || "#3b82f6",
                  } as React.CSSProperties
                }
              >
                <span className="jp-ach-circle-wrap">
                  <span className="jp-ach-circle">
                    {item.isUnlocked && hasUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={item.icon}
                        alt=""
                        width={30}
                        height={30}
                        className="jp-ach-img"
                      />
                    ) : (
                      <AchievementGlyph icon={item.icon} size={28} />
                    )}
                  </span>
                  <span className="jp-ach-status-dot" aria-hidden="true">
                    {item.isUnlocked ? (
                      <Check size={10} strokeWidth={3} />
                    ) : (
                      <Lock size={10} strokeWidth={2.5} />
                    )}
                  </span>
                </span>
                <span className="jp-ach-title">{item.title}</span>
                <span className="jp-ach-xp">
                  <bdi dir="ltr">+{toFa(item.xpReward)} XP</bdi>
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* SECTION 4: LEADERBOARD (جدول برترین‌ها) */}
      <section className="jp-panel" aria-labelledby="jp-leaderboard-title">
        <div className="jp-panel-head">
          <div className="jp-panel-title-wrap">
            <span className="jp-panel-icon jp-panel-icon-amber">
              <Trophy size={20} aria-hidden="true" />
            </span>
            <div>
              <h2 id="jp-leaderboard-title">جدول برترین‌ها</h2>
              <p className="jp-panel-subtitle">
                رتبه‌بندی یادگیرندگان برتر سامانه جهت
              </p>
            </div>
          </div>
          {rank != null ? (
            <span className="jp-count-pill">رتبه شما: {toFa(rank)}</span>
          ) : null}
        </div>

        <div className="jp-lb-tabs" role="tablist" aria-label="بازه زمانی">
          {periodTabs.map((tab) => {
            const active = leaderboardPeriod === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                className={`jp-day-chip ${active ? "is-active" : ""}`}
                onClick={() => setLeaderboardPeriod(tab.id)}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {leaderboardEntries.length > 0 ? (
          <div role="tabpanel">
            {podiumOrder ? (
              <div className="jp-lb-podium" aria-label="سه نفر برتر">
                {podiumOrder.map(({ entry, color, height }) => (
                  <div
                    key={entry.id}
                    className="jp-podium-col"
                    style={
                      {
                        "--podium-color": color,
                      } as React.CSSProperties
                    }
                  >
                    <Trophy
                      size={24}
                      className="jp-podium-crown"
                      aria-hidden="true"
                    />
                    <span className="jp-podium-avatar">
                      {entry.avatar ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={entry.avatar}
                          alt={entry.name}
                          width={46}
                          height={46}
                        />
                      ) : (
                        toFa(entry.rank)
                      )}
                    </span>
                    <span className="jp-podium-name">
                      {entry.name.split(" ")[0]}
                    </span>
                    <span className="jp-podium-xp">
                      <bdi dir="ltr">{toFa(entry.xp)} XP</bdi>
                    </span>
                    <div
                      className="jp-podium-pillar"
                      style={{ blockSize: `${height}px` }}
                    >
                      {toFa(entry.rank)}
                    </div>
                  </div>
                ))}
              </div>
            ) : null}

            <div className="jp-lb-list">
              {leaderboardEntries.map((entry) => (
                <div
                  key={entry.id}
                  className={`jp-lb-row ${entry.isMe ? "is-me" : ""}`}
                >
                  <span className="jp-lb-rank">{toFa(entry.rank)}</span>
                  <span className="jp-lb-avatar">
                    {entry.avatar ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={entry.avatar}
                        alt={entry.name}
                        width={38}
                        height={38}
                      />
                    ) : (
                      <UserRound size={19} aria-hidden="true" />
                    )}
                  </span>
                  <div className="jp-lb-user">
                    <div className="jp-lb-name-line">
                      <span className="jp-lb-name">{entry.name}</span>
                      {entry.isMe ? (
                        <span className="jp-lb-me-tag">شما</span>
                      ) : null}
                    </div>
                    <span className="jp-lb-streak">
                      <Flame size={13} aria-hidden="true" />
                      <span>{toFa(entry.streak)} روز استمرار</span>
                    </span>
                  </div>
                  <span className="jp-lb-xp">
                    <bdi dir="ltr">{toFa(entry.xp)} XP</bdi>
                  </span>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className="jp-lb-empty" role="tabpanel">
            <Trophy size={42} aria-hidden="true" />
            <p>هنوز کسی امتیاز نگرفته. تو اول باش!</p>
          </div>
        )}
      </section>

      {/* Edit Avatar / Profile Quick Actions Sheet */}
      {editSheetOpen ? (
        <div
          className="jp-modal-backdrop"
          onClick={() => setEditSheetOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="jp-edit-sheet-title"
        >
          <div
            className="jp-sheet"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="jp-sheet-handle" aria-hidden="true" />
            <h3 id="jp-edit-sheet-title" className="jp-sheet-title">
              ویرایش تصویر پروفایل
            </h3>
            <div className="jp-sheet-actions">
              <button
                type="button"
                className="jp-sheet-item"
                onClick={() => fileInputRef.current?.click()}
              >
                <ImagePlus size={20} aria-hidden="true" />
                <span>انتخاب تصویر از دستگاه</span>
              </button>
              <Link
                href="/learn/profile/edit"
                className="jp-sheet-item"
                onClick={() => setEditSheetOpen(false)}
              >
                <Pencil size={20} aria-hidden="true" />
                <span>ویرایش اطلاعات پروفایل</span>
              </Link>
              <Link
                href="/learn/settings"
                className="jp-sheet-item is-muted"
                onClick={() => setEditSheetOpen(false)}
              >
                <Settings size={20} aria-hidden="true" />
                <span>رفتن به تنظیمات حساب</span>
              </Link>
            </div>
            <button
              type="button"
              className="jp-sheet-close"
              onClick={() => setEditSheetOpen(false)}
            >
              بستن
            </button>
          </div>
        </div>
      ) : null}

      {/* Achievement Detail Modal */}
      {selectedAchievement ? (
        <div
          className="jp-modal-backdrop"
          onClick={() => setSelectedAchievement(null)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="jp-ach-modal-title"
        >
          <div
            className="jp-sheet jp-ach-modal"
            onClick={(e) => e.stopPropagation()}
            style={
              {
                "--ach-color": selectedAchievement.color || "#3b82f6",
              } as React.CSSProperties
            }
          >
            <button
              type="button"
              className="jp-modal-x"
              aria-label="بستن"
              onClick={() => setSelectedAchievement(null)}
            >
              <X size={20} aria-hidden="true" />
            </button>

            <div
              className={`jp-ach-modal-orb ${
                selectedAchievement.isUnlocked ? "is-unlocked" : "is-locked"
              }`}
            >
              {selectedAchievement.isUnlocked ? (
                isImageUrl(selectedAchievement.icon) ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={selectedAchievement.icon}
                    alt=""
                    width={46}
                    height={46}
                    className="jp-ach-img"
                  />
                ) : (
                  <AchievementGlyph icon={selectedAchievement.icon} size={44} />
                )
              ) : (
                <Lock size={42} aria-hidden="true" />
              )}
            </div>

            <h3 id="jp-ach-modal-title" className="jp-ach-modal-title">
              {selectedAchievement.title}
            </h3>
            <p className="jp-ach-modal-desc">
              {selectedAchievement.description}
            </p>

            <div className="jp-ach-modal-chips">
              <span className="jp-reward-chip is-xp">
                <Star size={15} fill="currentColor" aria-hidden="true" />
                <bdi dir="ltr">+{toFa(selectedAchievement.xpReward)} XP</bdi>
              </span>
              {selectedAchievement.gemsReward > 0 ? (
                <span className="jp-reward-chip is-gems">
                  <Diamond size={15} aria-hidden="true" />
                  <span>+{toFa(selectedAchievement.gemsReward)} الماس</span>
                </span>
              ) : null}
              <span
                className={`jp-reward-chip ${
                  selectedAchievement.isUnlocked ? "is-ok" : "is-lock"
                }`}
              >
                {selectedAchievement.isUnlocked ? (
                  <CheckCircle2 size={15} aria-hidden="true" />
                ) : (
                  <Lock size={15} aria-hidden="true" />
                )}
                <span>
                  {selectedAchievement.isUnlocked ? "آزاد شده" : "هنوز قفل است"}
                </span>
              </span>
            </div>

            <button
              type="button"
              className="jp-sheet-close"
              onClick={() => setSelectedAchievement(null)}
            >
              بستن
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
