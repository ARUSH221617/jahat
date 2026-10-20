"use client";

import { useEffect, useRef, useState } from "react";

import { VideoPlayer } from "@/components/ui/video-player";
import { Button } from "@/components/ui/button";
import { Loader2, Search, ShieldAlert, Lock } from "lucide-react";

export interface WatchClientProps {
  lessonId: string;
  lessonTitle: string;
  courseTitle: string;
  userEmail: string;
  watermark: string;
  initialTime: number;
  hlsMasterUrl?: string | null;
}

interface CopilotHit {
  lessonId: string;
  text: string;
  startSecond: number;
  endSecond: number | null;
  seekUrl: string;
}

/**
 * Client orchestration for /watch/:videoId.
 * 1. Claims a device (localStorage) and opens a session via /api/v1/devices.
 * 2. On Deny (403 too_many_devices/sessions) renders the block screen.
 * 3. Loads the AES-128 encrypted playlist and hands playback to the secure
 *    player. Provides an AI Copilot search that returns exact seconds (?t=XXs).
 */
export function WatchClient({
  lessonId,
  lessonTitle,
  courseTitle,
  userEmail,
  watermark,
  initialTime,
  hlsMasterUrl,
}: WatchClientProps) {
  const [denied, setDenied] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [videoSrc, setVideoSrc] = useState<string | null>(null);
  const [playingGrantToken, setPlayingGrantToken] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [hits, setHits] = useState<CopilotHit[]>([]);
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const sessionRef = useRef<string | null>(null);
  const playerKey = useRef(0);

  // Claim device + open session (or surface Deny).
  useEffect(() => {
    let cancelled = false;

    const claim = async () => {
      let fingerprint = localStorage.getItem("jahat-device-id");
      if (!fingerprint) {
        fingerprint =
          "dev_" + Math.random().toString(36).slice(2) + Date.now().toString(36);
        localStorage.setItem("jahat-device-id", fingerprint);
      }

      const savedToken = sessionStorage.getItem(`jahat-session:${lessonId}`);
      if (savedToken) {
        sessionRef.current = savedToken;
        if (!cancelled) setReady(true);
        return;
      }

      const res = await fetch("/api/v1/devices", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fingerprint,
          name: `${navigator.platform || "browser"} (${navigator.userAgent?.slice(0, 30) || "unknown"})`,
        }),
      });
      if (cancelled) return;

      if (res.status === 403) {
        const data = await res.json().catch(() => ({}));
        setDenied(data.error || "محدودیت دستگاه/نشست");
        return;
      }
      if (!res.ok) {
        setError("خطا در ایجاد نشست");
        return;
      }
      const data = await res.json();
      sessionRef.current = data.session.sessionToken;
      sessionStorage.setItem(`jahat-session:${lessonId}`, data.session.sessionToken);
      if (!cancelled) setReady(true);
    };

    claim();
    return () => {
      cancelled = true;
    };
  }, [lessonId]);

  // Load playlist src once session is ready (re-fetch grants every load).
  const loadVideo = async () => {
    if (!sessionRef.current) return;
    setError(null);
    setPlayingGrantToken(null);
    setReady(false);
    try {
      // Prioritize encrypted HLS playlist over raw video
      const streamUrl =
        hlsMasterUrl ||
        `/api/v1/media/playlist?lesson=${encodeURIComponent(lessonId)}&session=${encodeURIComponent(sessionRef.current)}`;
      setVideoSrc(streamUrl);
      playerKey.current += 1;
      setReady(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در بارگذاری ویدیو");
    }
  };

  useEffect(() => {
    if (ready) loadVideo();
  }, [ready]);

  const runSearch = async () => {
    if (!query.trim() || searching) return;
    setSearching(true);
    try {
      const res = await fetch("/api/v1/copilot/search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          query: query.trim(),
          lessonId,
          sessionToken: sessionRef.current,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "خطا در جستجوی هوشمند");
        setHits([]);
        return;
      }
      setHits(data.results || []);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در جستجو");
    } finally {
      setSearching(false);
    }
  };

  // Deny screen (max 3 devices / 2 sessions).
  if (denied) {
    return (
      <div dir="rtl" className="rounded-3xl bg-white border border-red-100 p-10 text-center max-w-lg mx-auto mt-10">
        <ShieldAlert className="w-12 h-12 mx-auto mb-3 text-red-500" />
        <h1 className="text-xl font-extrabold text-[#004e75] mb-2">نشست شما مسدود شد</h1>
        <p className="text-sm text-slate-500 mb-4">{denied}</p>
        <p className="text-xs text-slate-400 mb-6">
          طبق قوانین پلتفرم حداکثر ۳ دستگاه و ۲ نشست همزمان مجاز است. برای رفع محدودیت، یکی از دستگاه‌های قبلی را از پنل کاربری خارج کنید.
        </p>
        <Button variant="outline" onClick={() => (window.location.href = "/dashboard")}>
          بازگشت به پنل کاربری
        </Button>
      </div>
    );
  }

  return (
    <div dir="rtl" className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <p className="text-xs text-[#219ebc] font-bold">{courseTitle}</p>
          <h1 className="text-xl font-extrabold text-[#004e75]">{lessonTitle}</h1>
        </div>
        <span className="inline-flex items-center gap-1.5 text-[11px] text-slate-400 font-semibold bg-white border border-slate-100 rounded-full px-3 py-1.5">
          <Lock className="w-3 h-3" /> پخش امن · {userEmail}
        </span>
      </div>

      <div className="relative">
        {ready && videoSrc ? (
          <VideoPlayer
            key={playerKey.current}
            src={videoSrc}
            watermarkText={watermark}
            initialTime={initialTime}
          />
        ) : (
          <div className="w-full aspect-video rounded-xl bg-slate-200 flex items-center justify-center text-slate-400">
            <Loader2 className="w-8 h-8 animate-spin" />
          </div>
        )}
      </div>

      {/* AI Copilot */}
      <div className="bg-white rounded-3xl border border-slate-100 p-5 shadow-sm space-y-3">
        <div className="flex items-center gap-2">
          <Search className="w-4 h-4 text-[#219ebc]" />
          <h2 className="font-extrabold text-[#004e75] text-sm">دستیار AI کاپایلوت</h2>
          <span className="text-[10px] text-slate-400 font-medium">جستجوی برداری در متن درس</span>
        </div>

        <div className="flex gap-2">
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && runSearch()}
            placeholder="مثلاً: مفهوم مشتق را در چند دقیقه توضیح می‌دهد؟"
            className="flex-1 h-11 px-4 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#219ebc]/30"
          />
          <Button onClick={runSearch} disabled={searching} className="h-11 rounded-xl bg-[#219ebc] hover:bg-[#1a8da9] text-white font-bold">
            {searching ? <Loader2 className="w-4 h-4 animate-spin" /> : "جستجو"}
          </Button>
        </div>

        {hits.map((hit, i) => (
          <div key={i} className="rounded-2xl border border-slate-100 bg-slate-50/50 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex-1">
              <p className="text-xs text-slate-600 leading-relaxed line-clamp-3">{hit.text}</p>
              <p className="text-[10px] text-slate-400 font-semibold mt-1.5">
                دقیقه {Math.floor(hit.startSecond / 60)}:{String(hit.startSecond % 60).padStart(2, "0")}
                {hit.endSecond ? ` — ${Math.floor(hit.endSecond / 60)}:${String(hit.endSecond % 60).padStart(2, "0")}` : ""}
              </p>
            </div>
            <button
              onClick={() => (window.location.href = `/watch/${hit.lessonId}?t=${hit.startSecond}s`)}
              className="text-[11px] font-bold text-[#219ebc] hover:underline shrink-0"
            >
              پرش به این لحظه
            </button>
          </div>
        ))}

        {error && <p className="text-xs text-red-500 font-medium">{error}</p>}
      </div>
    </div>
  );
}
