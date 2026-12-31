"use client";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { StudentInstall } from "./install";
import {
  Map,
  Feather,
  House,
  MessagesSquare,
  UserRound,
  Bell,
  Menu,
  ChevronLeft,
  ChevronDown,
  ClipboardList,
  Layers3,
  Lightbulb,
  ChartNoAxesCombined,
  Trophy,
  Settings,
  WifiOff,
} from "lucide-react";
const main = [
  ["roadmap", "نقشه راه", Map],
  ["gamification", "جهت‌یار", Feather],
  ["", "خانه", House],
  ["chat", "گفتگو", MessagesSquare],
  ["profile", "پروفایل", UserRound],
] as const;
const more = [
  ["exams", "آزمون‌ها", ClipboardList],
  ["review", "مرور", Layers3],
  ["remedial", "رفع اشکال", Lightbulb],
  ["reports", "گزارش‌ها", ChartNoAxesCombined],
  ["gamification/leaderboard", "لیگ‌ها", Trophy],
  ["notifications", "اعلان‌ها", Bell],
  ["settings", "تنظیمات", Settings],
] as const;

function Tools({ path }: { path: string }) {
  return more.map(([p, name, Icon]) => {
    const href = "/learn/" + p;
    const current = path === href || path.startsWith(href + "/");
    return (
      <Link key={p} href={href} aria-current={current ? "page" : undefined}>
        <Icon size={18} aria-hidden="true" />
        {name}
      </Link>
    );
  });
}
export default function Shell({
  children,
  theme,
  motion,
}: {
  children: React.ReactNode;
  theme?: string;
  motion?: string;
}) {
  const path = usePathname(),
    router = useRouter(),
    part = path.split("/")[2] || "";
  const [offline, setOffline] = useState(false);
  useEffect(() => {
    const update = () => {
      setOffline(!navigator.onLine);
      if (navigator.onLine) router.refresh();
    };
    setOffline(!navigator.onLine);
    window.addEventListener("offline", update);
    window.addEventListener("online", update);
    if ("serviceWorker" in navigator)
      navigator.serviceWorker
        .register("/student-worker.js", { scope: "/learn" })
        .catch(() => {});
    return () => {
      window.removeEventListener("offline", update);
      window.removeEventListener("online", update);
    };
  }, [router]);
  const mood = path.includes("/boss/")
    ? "arena"
    : ["", "roadmap", "gamification"].includes(part)
      ? "world"
      : "study";
  const label =
    more.find(([p]) => path === "/learn/" + p)?.[1] ||
    main.find(([p]) => p === part)?.[1] ||
    (part === "exam" ? "آزمون" : more.find(([p]) => p === part)?.[1]);
  return (
    <div
      lang="fa"
      dir="rtl"
      className={"student " + mood}
      data-theme={theme}
      data-motion={motion}
    >
      <a className="student-skip" href="#student-content">
        رفتن به محتوا
      </a>
      <div className="student-rail">
        <Link href="/learn" className="student-brand">
          <Image
            src="/images/logo-icon-jahat.png"
            alt=""
            width={40}
            height={40}
          />
          جهت
        </Link>
        <nav className="student-primary" aria-label="مسیرهای اصلی">
          {main.map(([p, name, Icon]) => (
            <Link
              key={p}
              aria-current={p === part ? "page" : undefined}
              href={"/learn" + (p ? "/" + p : "")}
            >
              <span className="student-nav-icon">
                <Icon size={21} aria-hidden="true" />
              </span>
              {name}
            </Link>
          ))}
        </nav>
        <details className="student-rail-tools" open>
          <summary>
            ابزارهای یادگیری <ChevronDown size={16} aria-hidden="true" />
          </summary>
          <nav className="student-tool-links" aria-label="ابزارهای یادگیری">
            <Tools path={path} />
          </nav>
        </details>
      </div>
      <main className="student-main" id="student-content" tabIndex={-1}>
        <header className="student-topbar">
          <Link href="/learn" className="student-top-home">
            جهت
          </Link>
          {label && (
            <>
              <ChevronLeft size={16} aria-hidden="true" />
              <span>{label}</span>
            </>
          )}
          <Link
            className="student-top-alerts"
            href="/learn/notifications"
            aria-label="اعلان‌ها"
          >
            <Bell size={21} aria-hidden="true" />
          </Link>
          <details
            className="student-mobile-menu"
            key={path}
            onKeyDown={(event) => {
              if (event.key !== "Escape" || !event.currentTarget.open) return;
              event.currentTarget.open = false;
              event.currentTarget.querySelector("summary")?.focus();
            }}
          >
            <summary aria-label="ابزارهای یادگیری">
              <Menu size={22} aria-hidden="true" />
            </summary>
            <nav className="student-tool-links" aria-label="ابزارهای یادگیری">
              <Tools path={path} />
            </nav>
          </details>
        </header>
        {offline && (
          <p className="student-offline" role="alert">
            <WifiOff size={20} aria-hidden="true" />
            آفلاین هستی. برای دریافت اطلاعات تازه و ثبت تغییرات دوباره وصل شو.
          </p>
        )}
        <fieldset disabled={offline}>{children}</fieldset>
        <StudentInstall visible={path === "/learn/settings" && !offline} />
      </main>
    </div>
  );
}
