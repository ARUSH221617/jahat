"use client";

import React, {
  useState,
  useRef,
  useEffect,
  useCallback,
  useMemo,
} from "react";
import Hls from "hls.js";
import { createHlsConfig } from "@/lib/hls-client";
import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  RotateCcw,
  RotateCw,
  StepForward,
  ChevronLeft,
  Volume2,
  VolumeX,
  Settings,
  Maximize,
  Minimize,
  SlidersHorizontal,
  RefreshCw,
  AlertCircle,
  ShieldAlert,
  Gauge,
  Lock,
  PictureInPicture2,
} from "lucide-react";
import { Button } from "@/components/ui/button";

export interface VideoPlayerProps {
  src?: string;
  poster?: string;
  title?: string;
  currentChapterTitle?: string;
  resolutions?: string[];
  durationSec?: number;
  watermarkText?: string;
  initialTime?: number;
  seekTo?: number | null;
  autoPlay?: boolean;
  secureMode?: boolean;
  pauseOnBlur?: boolean;
  className?: string;
  onEnded?: () => void;
  onProgress?: (positionSeconds: number, durationSeconds: number) => void;
  onNextVideo?: () => void;
  isAutoPlayEnabled?: boolean;
  onToggleAutoPlay?: () => void;
  onToggleTheater?: () => void;
  isTheaterMode?: boolean;
  chaptersList?: { id?: string; title: string; startTime: number; endTime?: number }[];
}

export function VideoPlayer({
  src = "",
  poster,
  title,
  currentChapterTitle = "",
  resolutions = [],
  durationSec = 0,
  watermarkText,
  initialTime = 0,
  seekTo,
  autoPlay = false,
  secureMode = false,
  pauseOnBlur = false,
  className = "",
  onEnded,
  onProgress,
  onNextVideo,
  isAutoPlayEnabled = true,
  onToggleAutoPlay,
  onToggleTheater,
  isTheaterMode = false,
  chaptersList = [],
}: VideoPlayerProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const progressRef = useRef<HTMLDivElement | null>(null);
  const hlsRef = useRef<Hls | null>(null);
  const hideTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const watermarkAnimRef = useRef<number | null>(null);

  // Error recovery counters
  const mediaErrorCountRef = useRef(0);
  const networkErrorCountRef = useRef(0);

  // Playback state
  const [isPlaying, setIsPlaying] = useState(false);
  const [hasStarted, setHasStarted] = useState(false);
  const [currentTime, setCurrentTime] = useState(initialTime || 0);
  const [duration, setDuration] = useState(durationSec || 0);
  const [volume, setVolume] = useState(0.8);

  useEffect(() => {
    if (durationSec > 0 && duration === 0) {
      setDuration(durationSec);
    }
  }, [durationSec, duration]);

  useEffect(() => {
    if (seekTo !== undefined && seekTo !== null && videoRef.current) {
      if (Math.abs(videoRef.current.currentTime - seekTo) > 0.3) {
        videoRef.current.currentTime = seekTo;
        setCurrentTime(seekTo);
      }
    }
  }, [seekTo]);
  const [isMuted, setIsMuted] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showControls, setShowControls] = useState(false);
  const [playbackSpeed, setPlaybackSpeed] = useState(1);
  const [showSettings, setShowSettings] = useState(false);
  const [settingsTab, setSettingsTab] = useState<"menu" | "speed" | "quality">(
    "menu"
  );
  const [isHoveringProgress, setIsHoveringProgress] = useState(false);
  const [isScrubbing, setIsScrubbing] = useState(false);
  const [hoverPositionSec, setHoverPositionSec] = useState<number | null>(null);
  const [hoverPositionPx, setHoverPositionPx] = useState<number>(0);

  // HLS State
  const [availableLevels, setAvailableLevels] = useState<
    { id: number; height: number; name: string }[]
  >([]);
  const [currentLevel, setCurrentLevel] = useState<number>(-1); // -1 = Auto
  const [error, setError] = useState<string | null>(null);
  const [isBuffering, setIsBuffering] = useState(false);
  const [retryNonce, setRetryNonce] = useState(0);

  // Security State
  const [tampered, setTampered] = useState(false);
  const [watermarkPos, setWatermarkPos] = useState({ x: 50, y: 50 });

  const isM3u8 = useMemo(() => src?.includes(".m3u8"), [src]);

  // Normalize video chapters for chunked segmented progress bar
  const normalizedChapters = useMemo(() => {
    if (!chaptersList || chaptersList.length === 0) return [];
    const sorted = [...chaptersList].sort((a, b) => a.startTime - b.startTime);
    const lastChapterEndTime = sorted[sorted.length - 1]?.endTime || 0;
    const mediaDuration =
      duration > 0
        ? duration
        : videoRef.current?.duration && !isNaN(videoRef.current.duration)
        ? videoRef.current.duration
        : durationSec > 0
        ? durationSec
        : 0;
    const totalDur =
      mediaDuration > 0
        ? mediaDuration
        : lastChapterEndTime > 0
        ? lastChapterEndTime
        : 100;

    const result: {
      id: string;
      title: string;
      startTime: number;
      endTime: number;
      segDuration: number;
    }[] = [];

    // Prepend intro if first chapter starts > 0
    if (sorted[0].startTime > 0) {
      result.push({
        id: "ch-intro-auto",
        title: "مقدمه",
        startTime: 0,
        endTime: sorted[0].startTime,
        segDuration: Math.max(0.5, sorted[0].startTime),
      });
    }

    for (let i = 0; i < sorted.length; i++) {
      const ch = sorted[i];
      const next = sorted[i + 1];
      const startTime = ch.startTime;
      const endTime = next
        ? ch.endTime && ch.endTime > startTime && ch.endTime <= next.startTime
          ? ch.endTime
          : next.startTime
        : ch.endTime && ch.endTime > startTime
        ? Math.min(ch.endTime, totalDur)
        : totalDur;

      result.push({
        id: ch.id || `ch-${i}`,
        title: ch.title,
        startTime,
        endTime,
        segDuration: Math.max(0.5, endTime - startTime),
      });

      if (next && ch.endTime && ch.endTime < next.startTime) {
        result.push({
          id: `ch-gap-${i}`,
          title: "ادامه ویدیو",
          startTime: ch.endTime,
          endTime: next.startTime,
          segDuration: Math.max(0.5, next.startTime - ch.endTime),
        });
      }
    }

    const lastEnd = result[result.length - 1]?.endTime || 0;
    if (totalDur > lastEnd && totalDur - lastEnd > 2) {
      result.push({
        id: "ch-outro-auto",
        title:
          sorted.length === 1
            ? "ادامه ویدیو"
            : totalDur - lastEnd > totalDur * 0.3
            ? "ادامه ویدیو"
            : "بخش پایانی",
        startTime: lastEnd,
        endTime: totalDur,
        segDuration: totalDur - lastEnd,
      });
    }

    return result;
  }, [chaptersList, duration, durationSec]);

  // Active chapter based on current playback time
  const currentChapter = useMemo(() => {
    if (normalizedChapters.length > 0) {
      const found = normalizedChapters.find(
        (ch) => currentTime >= ch.startTime && currentTime < ch.endTime
      );
      if (found) return found;
      if (
        currentTime >=
        normalizedChapters[normalizedChapters.length - 1]?.startTime
      ) {
        return normalizedChapters[normalizedChapters.length - 1];
      }
      return normalizedChapters[0];
    }
    return null;
  }, [normalizedChapters, currentTime]);

  // Controls auto-hide timer
  const handleMouseMove = useCallback(() => {
    if (!hasStarted) return;
    setShowControls(true);
    if (hideTimeoutRef.current) clearTimeout(hideTimeoutRef.current);
    if (isPlaying) {
      hideTimeoutRef.current = setTimeout(() => {
        if (!showSettings) {
          setShowControls(false);
        }
      }, 3500);
    }
  }, [hasStarted, isPlaying, showSettings]);

  // Floating Watermark Animation
  useEffect(() => {
    if (!watermarkText) return;
    let startTime = Date.now();

    const animateWatermark = () => {
      const elapsed = (Date.now() - startTime) / 1000;
      // Smooth floating path across screen
      const x = 50 + Math.sin(elapsed * 0.45) * 35;
      const y = 50 + Math.cos(elapsed * 0.35) * 35;
      setWatermarkPos({ x, y });
      watermarkAnimRef.current = requestAnimationFrame(animateWatermark);
    };

    watermarkAnimRef.current = requestAnimationFrame(animateWatermark);
    return () => {
      if (watermarkAnimRef.current) {
        cancelAnimationFrame(watermarkAnimRef.current);
      }
    };
  }, [watermarkText]);

  // Tamper detection in secure mode
  useEffect(() => {
    if (!secureMode || !containerRef.current || !videoRef.current) return;

    const observer = new MutationObserver((mutations) => {
      for (const m of mutations) {
        if (
          m.type === "attributes" &&
          (m.attributeName === "controls" ||
            m.attributeName === "controlslist" ||
            m.attributeName === "src")
        ) {
          if (videoRef.current?.hasAttribute("controls")) {
            setTampered(true);
            videoRef.current?.pause();
          }
        }
      }
    });

    observer.observe(containerRef.current, {
      attributes: true,
      subtree: true,
      attributeFilter: ["controls", "controlslist", "style", "class"],
    });

    return () => observer.disconnect();
  }, [secureMode]);

  // Pause on blur / tab switch if enabled
  useEffect(() => {
    if (!pauseOnBlur) return;
    const handleVisibilityChange = () => {
      if (document.hidden && videoRef.current && !videoRef.current.paused) {
        videoRef.current.pause();
        setIsPlaying(false);
      }
    };
    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () =>
      document.removeEventListener("visibilitychange", handleVisibilityChange);
  }, [pauseOnBlur]);

  // Initialize HLS or Native Video
  useEffect(() => {
    const video = videoRef.current;
    if (!video || !src) return;

    setError(null);
    setIsPlaying(false);
    setHasStarted(false);
    setShowControls(false);
    setIsBuffering(false);
    mediaErrorCountRef.current = 0;
    networkErrorCountRef.current = 0;

    if (isM3u8) {
      if (Hls.isSupported()) {
        if (hlsRef.current) {
          hlsRef.current.destroy();
        }

        const hls = new Hls(
          createHlsConfig(Hls, {
            maxBufferLength: 30,
            maxMaxBufferLength: 60,
            backBufferLength: 30,
            capLevelToPlayerSize: true,
            enableWorker: true,
            lowLatencyMode: false,
          })
        );

        hlsRef.current = hls;
        hls.loadSource(src);
        hls.attachMedia(video);

        hls.on(Hls.Events.MANIFEST_PARSED, (_event, data) => {
          if (data.levels && data.levels.length > 0) {
            const levels = data.levels.map((lvl, index) => ({
              id: index,
              height: lvl.height,
              name: lvl.height ? `${lvl.height}p` : `کیفیت ${index + 1}`,
            }));
            setAvailableLevels(levels);
          }
          if (initialTime > 0) {
            video.currentTime = initialTime;
          }
          if (autoPlay) {
            video
              .play()
              .then(() => setIsPlaying(true))
              .catch(() => { });
          }
        });

        hls.on(Hls.Events.ERROR, (_event, data) => {
          if (data.fatal) {
            const statusCode = data.response?.code;
            const isClientHttpError =
              typeof statusCode === "number" &&
              statusCode >= 400 &&
              statusCode < 500;
            const isNonRecoverableManifestError =
              data.details === Hls.ErrorDetails.MANIFEST_PARSING_ERROR ||
              (data.details === Hls.ErrorDetails.MANIFEST_LOAD_ERROR &&
                isClientHttpError);

            if (isClientHttpError || isNonRecoverableManifestError) {
              console.warn("Unrecoverable HLS stream error:", data);
              setError("ویدیوی استریم در دسترس نیست یا هنوز پردازش نشده است.");
              setIsPlaying(false);
              setIsBuffering(false);
              hls.destroy();
              if (hlsRef.current === hls) {
                hlsRef.current = null;
              }
              return;
            }

            switch (data.type) {
              case Hls.ErrorTypes.NETWORK_ERROR:
                networkErrorCountRef.current++;
                if (networkErrorCountRef.current <= 3) {
                  const delay = Math.pow(2, networkErrorCountRef.current - 1) * 1000;
                  console.warn(
                    `HLS network error, attempting to recover with backoff (${delay}ms)...`,
                    data
                  );
                  setTimeout(() => {
                    if (hlsRef.current === hls) {
                      hls.startLoad();
                    }
                  }, delay);
                } else if (
                  hls.levels &&
                  hls.levels.length > 1 &&
                  hls.currentLevel > 0
                ) {
                  console.warn(
                    "HLS network error max retries reached, degrading level to lower resolution..."
                  );
                  networkErrorCountRef.current = 0;
                  const nextLevel = hls.currentLevel - 1;
                  hls.currentLevel = nextLevel;
                  setCurrentLevel(nextLevel);
                  hls.startLoad();
                } else {
                  console.error("HLS network error max retries reached:", data);
                  setError("خطا در برقراری ارتباط با سرور استریم ویدیو");
                  setIsPlaying(false);
                  setIsBuffering(false);
                  hls.destroy();
                  if (hlsRef.current === hls) {
                    hlsRef.current = null;
                  }
                }
                break;
              case Hls.ErrorTypes.MEDIA_ERROR:
                if (data.details === Hls.ErrorDetails.MANIFEST_INCOMPATIBLE_CODECS_ERROR) {
                  console.error(
                    "Unrecoverable HLS incompatible codecs error:",
                    data
                  );
                  setError(
                    "مرورگر شما از کدک‌های این ویدیو (H.264 / AAC) پشتیبانی نمی‌کند. لطفاً از مرورگر Chrome، Edge، Firefox یا Safari به‌روز استفاده کنید."
                  );
                  setIsPlaying(false);
                  setIsBuffering(false);
                  hls.destroy();
                  if (hlsRef.current === hls) {
                    hlsRef.current = null;
                  }
                  break;
                }
                mediaErrorCountRef.current++;
                if (
                  data.details === "fragParsingError" ||
                  data.details === "keyLoadError" ||
                  mediaErrorCountRef.current > 3
                ) {
                  console.error(
                    "Fatal unrecoverable HLS fragment decoding error:",
                    data
                  );
                  setError(
                    "امکان رمزگشایی یا پخش قطعات این استریم وجود ندارد (کلید نامعتبر یا قطعات آسیب‌دیده)."
                  );
                  setIsPlaying(false);
                  setIsBuffering(false);
                  hls.destroy();
                  if (hlsRef.current === hls) {
                    hlsRef.current = null;
                  }
                } else {
                  console.warn(
                    `HLS media error (${mediaErrorCountRef.current}), attempting recoverMediaError...`,
                    data
                  );
                  hls.recoverMediaError();
                }
                break;
              default:
                console.error("Fatal HLS error:", data);
                setError("خطا در بارگذاری استریم ویدیوی HLS");
                setIsPlaying(false);
                setIsBuffering(false);
                hls.destroy();
                if (hlsRef.current === hls) {
                  hlsRef.current = null;
                }
                break;
            }
          }
        });
      } else if (video.canPlayType("application/vnd.apple.mpegurl")) {
        // Native HLS for Safari / iOS
        video.src = src;
        video.load();
        if (initialTime > 0) video.currentTime = initialTime;
      } else {
        setError("مرورگر شما از پخش مستقیم HLS پشتیبانی نمی‌کند.");
      }
    } else {
      if (hlsRef.current) {
        hlsRef.current.destroy();
        hlsRef.current = null;
      }
      video.src = src;
      video.load();
      if (initialTime > 0) video.currentTime = initialTime;
    }

    const handleTimeUpdate = () => {
      setCurrentTime(video.currentTime);
      if (
        video.duration &&
        !isNaN(video.duration) &&
        (!duration || Math.abs(video.duration - duration) > 1)
      ) {
        setDuration(video.duration);
      }
      onProgress?.(video.currentTime, video.duration || duration || 0);
    };

    const handleLoadedMetadata = () => {
      // The media's own length can refine slightly after a load (PTS
      // rounding, MSE duration settling). Adopting every refinement
      // rebuilds the pipeline — `duration` is a dependency of the setup
      // effect above — and a rebuild throws away any seek, so like
      // `handleTimeUpdate` only real corrections (over a second) land.
      if (
        video.duration &&
        !isNaN(video.duration) &&
        Math.abs(video.duration - duration) > 1
      ) {
        setDuration(video.duration);
      }
    };

    const handleEnded = () => {
      setIsPlaying(false);
      onEnded?.();
    };

    const handleWaiting = () => setIsBuffering(true);
    const handlePlaying = () => {
      setIsBuffering(false);
      setIsPlaying(true);
      setHasStarted(true);
    };
    const handlePause = () => setIsPlaying(false);

    video.addEventListener("timeupdate", handleTimeUpdate);
    video.addEventListener("loadedmetadata", handleLoadedMetadata);
    video.addEventListener("durationchange", handleLoadedMetadata);
    video.addEventListener("ended", handleEnded);
    video.addEventListener("waiting", handleWaiting);
    video.addEventListener("playing", handlePlaying);
    video.addEventListener("pause", handlePause);

    return () => {
      if (hlsRef.current) {
        hlsRef.current.destroy();
        hlsRef.current = null;
      }
      video.removeEventListener("timeupdate", handleTimeUpdate);
      video.removeEventListener("loadedmetadata", handleLoadedMetadata);
      video.removeEventListener("durationchange", handleLoadedMetadata);
      video.removeEventListener("ended", handleEnded);
      video.removeEventListener("waiting", handleWaiting);
      video.removeEventListener("playing", handlePlaying);
      video.removeEventListener("pause", handlePause);
    };
  }, [src, isM3u8, initialTime, autoPlay, duration, retryNonce]);

  // Scrubbing handling
  useEffect(() => {
    if (!isScrubbing) return;
    const handleUp = () => setIsScrubbing(false);
    const handleMove = (e: MouseEvent) => {
      if (!progressRef.current || !duration) return;
      const rect = progressRef.current.getBoundingClientRect();
      const pos = Math.max(0, Math.min((e.clientX - rect.left) / rect.width, 1));
      const seekTime = pos * duration;
      if (videoRef.current) videoRef.current.currentTime = seekTime;
      setCurrentTime(seekTime);
    };
    window.addEventListener("mouseup", handleUp);
    window.addEventListener("mousemove", handleMove);
    return () => {
      window.removeEventListener("mouseup", handleUp);
      window.removeEventListener("mousemove", handleMove);
    };
  }, [isScrubbing, duration]);

  // Toggle Play / Pause
  const togglePlay = useCallback(() => {
    const video = videoRef.current;
    if (!video) return;
    if (error) return;
    if (isM3u8 && Hls.isSupported() && !hlsRef.current) {
      setIsPlaying(false);
      setHasStarted(false);
      setShowControls(false);
      setError("ویدیوی استریم در دسترس نیست یا هنوز پردازش نشده است.");
      return;
    }
    if (isPlaying) {
      video.pause();
    } else {
      setHasStarted(true);
      setShowControls(true);
      const playPromise = video.play();
      if (playPromise !== undefined) {
        playPromise
          .then(() => {
            setIsPlaying(true);
            setHasStarted(true);
            setError(null);
          })
          .catch((e) => {
            if (e?.name !== "AbortError") {
              console.warn("Video playback error:", e);
              setIsPlaying(false);
              setHasStarted(false);
              setShowControls(false);
              setError("ویدیوی استریم در دسترس نیست یا هنوز پردازش نشده است.");
            }
          });
      }
    }
  }, [isPlaying, error, isM3u8]);

  // Seek
  const handleSeek = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!videoRef.current || !duration) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const pos = Math.max(0, Math.min((e.clientX - rect.left) / rect.width, 1));
    const seekTime = pos * duration;
    videoRef.current.currentTime = seekTime;
    setCurrentTime(seekTime);
  };

  // Hover on Progress Bar
  const handleProgressMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!progressRef.current || !duration) return;
    const rect = progressRef.current.getBoundingClientRect();
    const offsetX = e.clientX - rect.left;
    const pos = Math.max(0, Math.min(offsetX / rect.width, 1));
    setHoverPositionSec(pos * duration);
    setHoverPositionPx(offsetX);
  };

  const skipTime = (seconds: number) => {
    if (!videoRef.current) return;
    const newTime = Math.max(
      0,
      Math.min(videoRef.current.currentTime + seconds, duration)
    );
    videoRef.current.currentTime = newTime;
    setCurrentTime(newTime);
  };

  const handleVolumeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = parseFloat(e.target.value);
    setVolume(val);
    if (videoRef.current) {
      videoRef.current.volume = val;
      videoRef.current.muted = val === 0;
    }
    setIsMuted(val === 0);
  };

  const toggleMute = () => {
    if (!videoRef.current) return;
    if (isMuted) {
      videoRef.current.muted = false;
      videoRef.current.volume = volume || 0.5;
      setIsMuted(false);
    } else {
      videoRef.current.muted = true;
      setIsMuted(true);
    }
  };

  const toggleFullscreen = useCallback(() => {
    if (!containerRef.current) return;
    if (!document.fullscreenElement) {
      containerRef.current
        .requestFullscreen()
        .then(() => setIsFullscreen(true))
        .catch(() => { });
    } else {
      document
        .exitFullscreen()
        .then(() => setIsFullscreen(false))
        .catch(() => { });
    }
  }, []);

  const [isPip, setIsPip] = useState(false);

  const togglePip = useCallback(async () => {
    if (!videoRef.current) return;
    try {
      if (document.pictureInPictureElement) {
        await document.exitPictureInPicture();
        setIsPip(false);
      } else if (document.pictureInPictureEnabled) {
        await videoRef.current.requestPictureInPicture();
        setIsPip(true);
      }
    } catch (e) {
      console.warn("PiP error:", e);
    }
  }, []);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    const onEnter = () => setIsPip(true);
    const onLeave = () => setIsPip(false);
    video.addEventListener("enterpictureinpicture", onEnter);
    video.addEventListener("leavepictureinpicture", onLeave);
    return () => {
      video.removeEventListener("enterpictureinpicture", onEnter);
      video.removeEventListener("leavepictureinpicture", onLeave);
    };
  }, []);

  // Keyboard shortcuts guarded against active input/textarea focus
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const active = document.activeElement;
      if (active) {
        const tag = active.tagName.toLowerCase();
        if (
          tag === "input" ||
          tag === "textarea" ||
          (active as HTMLElement).isContentEditable
        ) {
          return;
        }
      }

      const key = e.key.toLowerCase();
      if (e.code === "Space" || key === "k") {
        e.preventDefault();
        togglePlay();
      } else if (key === "j") {
        e.preventDefault();
        if (videoRef.current) {
          const newTime = Math.max(0, videoRef.current.currentTime - 10);
          videoRef.current.currentTime = newTime;
          setCurrentTime(newTime);
        }
      } else if (key === "l") {
        e.preventDefault();
        if (videoRef.current) {
          const newTime = Math.min(duration || 0, videoRef.current.currentTime + 10);
          videoRef.current.currentTime = newTime;
          setCurrentTime(newTime);
        }
      } else if (key === "m") {
        e.preventDefault();
        toggleMute();
      } else if (key === "f") {
        e.preventDefault();
        toggleFullscreen();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [togglePlay, duration, toggleFullscreen]);

  const changePlaybackSpeed = (speed: number) => {
    setPlaybackSpeed(speed);
    if (videoRef.current) {
      videoRef.current.playbackRate = speed;
    }
    setShowSettings(false);
    setSettingsTab("menu");
  };

  const changeQualityLevel = (levelIndex: number) => {
    setCurrentLevel(levelIndex);
    if (hlsRef.current) {
      hlsRef.current.currentLevel = levelIndex;
    }
    setShowSettings(false);
    setSettingsTab("menu");
  };

  const handleRetry = () => {
    setError(null);
    mediaErrorCountRef.current = 0;
    networkErrorCountRef.current = 0;
    setRetryNonce((prev) => prev + 1);
  };

  // Keyboard controls
  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.target instanceof HTMLInputElement) return;
    switch (e.key.toLowerCase()) {
      case " ":
      case "k":
        e.preventDefault();
        togglePlay();
        break;
      case "f":
        e.preventDefault();
        toggleFullscreen();
        break;
      case "m":
        e.preventDefault();
        toggleMute();
        break;
      case "arrowleft":
      case "j":
        e.preventDefault();
        skipTime(-10);
        break;
      case "arrowright":
      case "l":
        e.preventDefault();
        skipTime(10);
        break;
      case "arrowup":
        e.preventDefault();
        setVolume((v) => {
          const nv = Math.min(1, v + 0.1);
          if (videoRef.current) videoRef.current.volume = nv;
          return nv;
        });
        break;
      case "arrowdown":
        e.preventDefault();
        setVolume((v) => {
          const nv = Math.max(0, v - 0.1);
          if (videoRef.current) videoRef.current.volume = nv;
          return nv;
        });
        break;
    }
  };

  const formatTime = (seconds: number) => {
    if (isNaN(seconds) || seconds <= 0) return "0:00";
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    const hrs = Math.floor(mins / 60);
    if (hrs > 0) {
      const remMins = mins % 60;
      return `${hrs}:${remMins < 10 ? "0" : ""}${remMins}:${secs < 10 ? "0" : ""}${secs}`;
    }
    return `${mins}:${secs < 10 ? "0" : ""}${secs}`;
  };

  const progressPercent = duration > 0 ? (currentTime / duration) * 100 : 0;

  // Tampered lock view
  if (tampered) {
    return (
      <div
        className={`flex items-center justify-center aspect-video rounded-2xl bg-red-950/90 border border-red-800 text-white shadow-2xl ${className}`}
        dir="rtl"
      >
        <div className="text-center px-6 py-8 max-w-md">
          <ShieldAlert className="w-12 h-12 mx-auto mb-3 text-red-400 animate-pulse" />
          <h3 className="font-extrabold text-base mb-1">
            پخش ویدیو به دلیل دستکاری امنیتی متوقف شد
          </h3>
          <p className="text-xs text-red-300/80 leading-relaxed mb-4">
            برای حفظ حقوق اثر و امنیت محتوا، هرگونه تغییر در ساختار پلیر موجب قفل
            موقت محتوا می‌گردد. لطفاً صفحه را تازه‌سازی (Refresh) نمایید.
          </p>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => window.location.reload()}
            className="text-xs gap-1.5"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            تازه‌سازی صفحه
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      tabIndex={0}
      onKeyDown={handleKeyDown}
      onMouseMove={handleMouseMove}
      onMouseLeave={() => isPlaying && setShowControls(false)}
      onContextMenu={(e) => e.preventDefault()}
      className={
        "relative w-full aspect-video rounded-2xl overflow-hidden bg-black shadow-2xl group select-none font-sans border border-white/10 ring-1 ring-black/20 focus:outline-none " +
        className
      }
      dir="ltr"
    >
      {/* Video Element */}
      <video
        ref={videoRef}
        poster={poster}
        onClick={togglePlay}
        playsInline
        crossOrigin="anonymous"
        controlsList="nodownload nofullscreen noremoteplayback"
        disablePictureInPicture
        className="w-full h-full object-contain cursor-pointer"
      />

      {/* Floating Dynamic Watermark */}
      {watermarkText && (
        <div
          className="absolute pointer-events-none z-15 transition-all duration-300 select-none drop-shadow-sm"
          style={{
            left: `${watermarkPos.x}%`,
            top: `${watermarkPos.y}%`,
            transform: "translate(-50%, -50%)",
          }}
        >
          <div className="border-0 border-white/15 px-3 py-1 rounded-full text-white/35 font-mono text-[11px] md:text-xs flex items-center gap-1.5">
            <span>{watermarkText}</span>
          </div>
        </div>
      )}

      {/* Top Banner with Top-Center Chapter */}
      <div
        className={
          "absolute top-0 inset-x-0 p-3 md:p-4 flex items-center justify-between pointer-events-none transition-all duration-300 z-20 bg-linear-to-b from-black/80 via-black/40 to-transparent " +
          (hasStarted && showControls
            ? "opacity-100 translate-y-0"
            : "opacity-0 -translate-y-2 pointer-events-none")
        }
        dir="rtl"
      >
        <div className="shrink-0" />

        {/* Top Center: Active Video Chapter (Simple text) */}
        {(currentChapter?.title || currentChapterTitle) && (
          <div className="absolute left-1/2 -translate-x-1/2 top-3 md:top-4 flex items-center justify-center pointer-events-auto z-10 max-w-[70%] sm:max-w-[80%]">
            <span
              onClick={() => {
                const el = document.getElementById("video-moments");
                if (el) el.scrollIntoView({ behavior: "smooth" });
              }}
              className="text-white/90 hover:text-white drop-shadow-md text-xs md:text-sm font-medium font-sans truncate select-none cursor-pointer transition-colors"
              title="فصل فعلی ویدیو"
            >
              {currentChapter?.title || currentChapterTitle}
            </span>
          </div>
        )}

        {/* Left (RTL end) spacer */}
        <div className="shrink-0" />
      </div>

      {/* Error Overlay */}
      {error && (
        <div className="absolute inset-0 bg-black/90 backdrop-blur-md flex flex-col items-center justify-center p-6 text-center z-30 gap-3.5 text-white" dir="rtl">
          <div className="p-3 rounded-full bg-amber-500/10 text-amber-400 border border-amber-500/20">
            <AlertCircle className="w-8 h-8" />
          </div>
          <div className="space-y-1 max-w-sm">
            <p className="text-sm font-bold text-amber-200">خطا در پخش استریم ویدیو</p>
            <p className="text-xs text-muted-foreground leading-relaxed">{error}</p>
          </div>
          <Button
            size="sm"
            variant="secondary"
            className="h-8.5 text-xs gap-1.5 px-4 rounded-xl mt-1"
            onClick={handleRetry}
          >
            <RefreshCw className="w-3.5 h-3.5" />
            تلاش مجدد
          </Button>
        </div>
      )}

      {/* Center Big Play Button Overlay */}
      {!isPlaying && !error && (
        <div
          onClick={togglePlay}
          className="absolute inset-0 flex items-center justify-center bg-black/25 backdrop-blur-[2px] transition-all cursor-pointer z-10"
        >
          <button
            type="button"
            aria-label="پخش ویدیو"
            className="w-18 h-18 md:w-20 md:h-20 rounded-full bg-white/10 backdrop-blur-xl border border-white/25 flex items-center justify-center text-white shadow-2xl hover:scale-110 hover:bg-white/20 active:scale-95 transition-all cursor-pointer group/btn"
          >
            <Play className="w-8 h-8 md:w-9 md:h-9 fill-white translate-x-0.5 group-hover/btn:scale-105 transition-transform" />
          </button>
        </div>
      )}

      {/* Buffering Spinner */}
      {isBuffering && !error && isPlaying && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-15">
          <div className="w-14 h-14 rounded-full bg-black/60 backdrop-blur-md border border-white/20 flex items-center justify-center text-primary animate-spin">
            <RefreshCw className="w-6 h-6" />
          </div>
        </div>
      )}

      {/* Glassmorphism Bottom Controls Bar */}
      <div
        className={
          "absolute inset-x-0 bottom-0 transition-all duration-300 z-20 flex flex-col bg-linear-to-t from-black/95 via-black/70 to-transparent pt-14 px-3 md:px-4 pb-3 " +
          (hasStarted && showControls
            ? "opacity-100 translate-y-0"
            : "opacity-0 translate-y-2 pointer-events-none")
        }
      >
        {/* Studio-style Full-width Scrubber */}
        <div
          ref={progressRef}
          dir="ltr"
          onClick={handleSeek}
          onMouseDown={() => setIsScrubbing(true)}
          onMouseEnter={() => setIsHoveringProgress(true)}
          onMouseLeave={() => {
            setIsHoveringProgress(false);
            setHoverPositionSec(null);
          }}
          onMouseMove={handleProgressMouseMove}
          className="relative w-full cursor-pointer py-2 group/progress"
        >
          {/* Hover Time Tooltip */}
          {isHoveringProgress && hoverPositionSec !== null && (
            <div
              className="absolute -top-10 -translate-x-1/2 bg-black/90 backdrop-blur-md border border-white/20 px-2.5 py-1 rounded-lg text-xs font-mono text-white pointer-events-none shadow-xl z-30 flex flex-col items-center gap-0.5 whitespace-nowrap"
              style={{ left: `${hoverPositionPx}px` }}
            >
              {(() => {
                const hoveredChapter = normalizedChapters.find(
                  (ch) =>
                    hoverPositionSec >= ch.startTime &&
                    hoverPositionSec < ch.endTime
                );
                return (
                  <>
                    {hoveredChapter && (
                      <span className="font-bold text-[11px] text-white/95 font-sans max-w-50 truncate">
                        {hoveredChapter.title}
                      </span>
                    )}
                    <span className="text-[10px] text-white/70">
                      {formatTime(hoverPositionSec)}
                    </span>
                  </>
                );
              })()}
            </div>
          )}

          {/* Progress Track: Chunked Segmented Bars for Video Chapters */}
          <div
            className="w-full flex items-center gap-[2.5px] transition-[height] duration-150 ease-out"
            style={{ height: isHoveringProgress || isScrubbing ? 7 : 4 }}
          >
            {normalizedChapters.length > 0 ? (
              normalizedChapters.map((ch) => {
                let filledPercent = 0;
                if (currentTime >= ch.endTime) {
                  filledPercent = 100;
                } else if (currentTime <= ch.startTime) {
                  filledPercent = 0;
                } else {
                  filledPercent = Math.max(
                    0,
                    Math.min(
                      100,
                      ((currentTime - ch.startTime) /
                        (ch.endTime - ch.startTime)) *
                        100
                    )
                  );
                }

                const isHovered =
                  hoverPositionSec !== null &&
                  hoverPositionSec >= ch.startTime &&
                  hoverPositionSec < ch.endTime;

                return (
                  <div
                    key={ch.id}
                    style={{ flex: `${ch.segDuration} 1 0%` }}
                    className={`relative h-full bg-white/25 rounded-xs overflow-hidden transition-colors ${
                      isHovered ? "bg-white/40" : ""
                    }`}
                  >
                    <div
                      className="absolute inset-y-0 left-0 bg-primary rounded-xs transition-all duration-75"
                      style={{ width: `${filledPercent}%` }}
                    />
                  </div>
                );
              })
            ) : (
              <div className="relative w-full h-full bg-white/25 rounded-full overflow-hidden">
                <div
                  className="absolute inset-y-0 left-0 bg-primary rounded-full transition-all duration-75"
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
            )}
          </div>

          {/* Scrubber Knob */}
          <div
            className="absolute bg-primary rounded-full shadow-md transition-transform duration-100 pointer-events-none border border-white/80 z-20"
            style={{
              width: 14,
              height: 14,
              left: `calc(${progressPercent}% - 7px)`,
              top: "50%",
              marginTop: isHoveringProgress || isScrubbing ? -7 : -5,
              transform:
                isHoveringProgress || isScrubbing ? "scale(1)" : "scale(0)",
            }}
          />
        </div>

        {/* Controls Row */}
        <div className="flex items-center justify-between text-white pt-1">
          {/* Left Buttons: Play, Next, Skip, Volume, Time, Chapter */}
          <div className="flex items-center gap-1 md:gap-1.5">
            {/* Play / Pause */}
            <button
              type="button"
              onClick={togglePlay}
              className="p-1.5 rounded-lg hover:bg-white/15 active:scale-90 transition-all cursor-pointer"
              title={isPlaying ? "توقف (Space)" : "پخش (Space)"}
            >
              {isPlaying ? (
                <Pause className="w-5 h-5 fill-current" />
              ) : (
                <Play className="w-5 h-5 fill-current" />
              )}
            </button>

            {/* Next Video Button */}
            {onNextVideo && (
              <button
                type="button"
                onClick={onNextVideo}
                className="p-1.5 rounded-lg hover:bg-white/15 active:scale-90 transition-all text-white/90 cursor-pointer"
                title="درس بعدی"
              >
                <StepForward className="w-4.5 h-4.5 fill-current" />
              </button>
            )}

            {/* Skip 5s Back */}
            <button
              type="button"
              onClick={() => skipTime(-5)}
              className="p-1.5 rounded-lg hover:bg-white/15 active:scale-90 transition-all text-white/90 cursor-pointer relative"
              title="۵ ثانیه قبل (←)"
            >
              <RotateCcw className="w-4.5 h-4.5" />
              <span className="absolute inset-0 flex items-center justify-center text-[8px] font-bold mt-0.5 pointer-events-none">
                5
              </span>
            </button>

            {/* Skip 5s Forward */}
            <button
              type="button"
              onClick={() => skipTime(5)}
              className="p-1.5 rounded-lg hover:bg-white/15 active:scale-90 transition-all text-white/90 cursor-pointer relative"
              title="۵ ثانیه بعد (→)"
            >
              <RotateCw className="w-4.5 h-4.5" />
              <span className="absolute inset-0 flex items-center justify-center text-[8px] font-bold mt-0.5 pointer-events-none">
                5
              </span>
            </button>

            {/* Volume Slider */}
            <div className="flex items-center gap-1 group/vol">
              <button
                type="button"
                onClick={toggleMute}
                className="p-1.5 rounded-lg hover:bg-white/15 active:scale-90 transition-all text-white/90 cursor-pointer"
                title={isMuted ? "وصل صدا (M)" : "قطع صدا (M)"}
              >
                {isMuted || volume === 0 ? (
                  <VolumeX className="w-5 h-5 text-destructive" />
                ) : (
                  <Volume2 className="w-5 h-5" />
                )}
              </button>
              <input
                type="range"
                min="0"
                max="1"
                step="0.05"
                value={isMuted ? 0 : volume}
                onChange={handleVolumeChange}
                className="w-0 group-hover/vol:w-16 md:group-hover/vol:w-20 transition-all duration-200 h-1 bg-white/30 rounded-lg appearance-none cursor-pointer accent-primary [&::-webkit-slider-thumb]:opacity-0 [&::-webkit-slider-thumb]:transition-opacity group-hover/vol:[&::-webkit-slider-thumb]:opacity-100"
              />
            </div>

            {/* Time Display */}
            <div className="text-xs md:text-[13px] text-white/90 px-1.5 tabular-nums whitespace-nowrap font-mono">
              {formatTime(currentTime)}
              <span className="text-white/40 mx-1">/</span>
              <span className="text-white/60">{formatTime(duration)}</span>
            </div>
          </div>

          {/* Right Buttons: Autoplay Switch, Settings, Fullscreen */}
          <div className="flex items-center gap-1 md:gap-1.5 shrink-0 relative">
            {/* Autoplay Toggle Switch */}
            {onToggleAutoPlay && (
              <button
                type="button"
                onClick={onToggleAutoPlay}
                className="p-1.5 rounded-lg hover:bg-white/15 transition-all flex items-center cursor-pointer"
                title={isAutoPlayEnabled ? "پخش خودکار فعال است" : "پخش خودکار غیرفعال است"}
              >
                <div
                  className={`w-7 h-3.5 rounded-full transition-colors relative flex items-center px-0.5 ${
                    isAutoPlayEnabled ? "bg-white text-black" : "bg-white/30"
                  }`}
                >
                  <div
                    className={`w-2.5 h-2.5 rounded-full bg-neutral-900 shadow-sm transition-transform duration-200 ${
                      isAutoPlayEnabled ? "translate-x-3.5 bg-neutral-900" : "translate-x-0 bg-white"
                    }`}
                  />
                </div>
              </button>
            )}
            {/* Settings & Quality Menu */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setShowSettings(!showSettings);
                  setSettingsTab("menu");
                }}
                className={
                  "p-1.5 rounded-lg hover:bg-white/15 active:scale-90 transition-all cursor-pointer flex items-center gap-1 " +
                  (showSettings ? "bg-white/20 text-white" : "text-white/90")
                }
                title="تنظیمات کیفیت و سرعت"
              >
                <Settings className="w-5 h-5" />
                {availableLevels.length > 0 && currentLevel !== -1 && (
                  <span className="text-[10px] font-mono font-bold bg-primary/80 px-1 rounded text-white hidden sm:inline">
                    {availableLevels[currentLevel]?.name}
                  </span>
                )}
              </button>

              {/* Glassmorphic Settings Flyout */}
              {showSettings && (
                <div
                  className="absolute bottom-12 right-0 w-48 rounded-2xl bg-zinc-950/95 backdrop-blur-xl border border-white/15 p-2 shadow-2xl z-40 text-xs text-white space-y-1 animate-in fade-in slide-in-from-bottom-2 duration-150"
                  dir="rtl"
                >
                  {settingsTab === "menu" && (
                    <>
                      {availableLevels.length > 0 && (
                        <button
                          type="button"
                          onClick={() => setSettingsTab("quality")}
                          className="w-full flex items-center justify-between p-2 rounded-xl hover:bg-white/10 transition-colors text-right cursor-pointer"
                        >
                          <div className="flex items-center gap-2">
                            <SlidersHorizontal className="w-4 h-4 text-primary" />
                            <span>کیفیت ویدیو</span>
                          </div>
                          <span className="text-[11px] font-mono text-muted-foreground">
                            {currentLevel === -1
                              ? "Auto"
                              : availableLevels[currentLevel]?.name}
                          </span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => setSettingsTab("speed")}
                        className="w-full flex items-center justify-between p-2 rounded-xl hover:bg-white/10 transition-colors text-right cursor-pointer"
                      >
                        <div className="flex items-center gap-2">
                          <Gauge className="w-4 h-4 text-blue-400" />
                          <span>سرعت پخش</span>
                        </div>
                        <span className="text-[11px] font-mono text-muted-foreground">
                          {playbackSpeed}x
                        </span>
                      </button>
                    </>
                  )}

                  {settingsTab === "speed" && (
                    <div className="space-y-1">
                      <div className="flex items-center justify-between px-2 py-1 border-b border-white/10 text-white/60 text-[11px]">
                        <span>سرعت پخش:</span>
                        <button
                          type="button"
                          onClick={() => setSettingsTab("menu")}
                          className="text-primary hover:underline cursor-pointer"
                        >
                          بازگشت
                        </button>
                      </div>
                      {[0.5, 0.75, 1, 1.25, 1.5, 2].map((speed) => (
                        <button
                          key={speed}
                          type="button"
                          onClick={() => changePlaybackSpeed(speed)}
                          className={
                            "w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg transition-all cursor-pointer font-mono " +
                            (playbackSpeed === speed
                              ? "bg-primary/20 text-primary font-bold"
                              : "hover:bg-white/10 text-white/80")
                          }
                        >
                          <span>{speed === 1 ? "عادی (1x)" : `${speed}x`}</span>
                          {playbackSpeed === speed && (
                            <span className="w-1.5 h-1.5 rounded-full bg-primary" />
                          )}
                        </button>
                      ))}
                    </div>
                  )}

                  {settingsTab === "quality" && (
                    <div className="space-y-1">
                      <div className="flex items-center justify-between px-2 py-1 border-b border-white/10 text-white/60 text-[11px]">
                        <span>کیفیت استریم:</span>
                        <button
                          type="button"
                          onClick={() => setSettingsTab("menu")}
                          className="text-primary hover:underline cursor-pointer"
                        >
                          بازگشت
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={() => changeQualityLevel(-1)}
                        className={
                          "w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg transition-all cursor-pointer " +
                          (currentLevel === -1
                            ? "bg-primary/20 text-primary font-bold"
                            : "hover:bg-white/10 text-white/80")
                        }
                      >
                        <span>خودکار (Auto)</span>
                        {currentLevel === -1 && (
                          <span className="w-1.5 h-1.5 rounded-full bg-primary" />
                        )}
                      </button>
                      {availableLevels.map((lvl) => (
                        <button
                          key={lvl.id}
                          type="button"
                          onClick={() => changeQualityLevel(lvl.id)}
                          className={
                            "w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg transition-all cursor-pointer font-mono " +
                            (currentLevel === lvl.id
                              ? "bg-primary/20 text-primary font-bold"
                              : "hover:bg-white/10 text-white/80")
                          }
                        >
                          <span>{lvl.name}</span>
                          {currentLevel === lvl.id && (
                            <span className="w-1.5 h-1.5 rounded-full bg-primary" />
                          )}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Theater Mode Toggle */}
            {onToggleTheater && (
              <button
                type="button"
                onClick={onToggleTheater}
                className="p-1.5 rounded-lg hover:bg-white/15 active:scale-90 transition-all text-white/90 cursor-pointer flex items-center justify-center"
                title={isTheaterMode ? "حالت پیش‌فرض (T)" : "حالت تئاتر (T)"}
              >
                {isTheaterMode ? (
                  <svg
                    className="w-5 h-5"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <rect x="5" y="7" width="14" height="10" rx="1.5" />
                  </svg>
                ) : (
                  <svg
                    className="w-5 h-5"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <rect x="2" y="6" width="20" height="12" rx="1.5" />
                  </svg>
                )}
              </button>
            )}

            {/* Picture in Picture (PiP) Toggle */}
            <button
              type="button"
              onClick={togglePip}
              className={`p-1.5 rounded-lg hover:bg-white/15 active:scale-90 transition-all cursor-pointer ${
                isPip ? "text-primary bg-white/20" : "text-white/90"
              }`}
              title={isPip ? "خروج از تصویر در تصویر" : "تصویر در تصویر (PiP)"}
            >
              <PictureInPicture2 className="w-5 h-5" />
            </button>

            {/* Fullscreen Toggle */}
            <button
              type="button"
              onClick={toggleFullscreen}
              className="p-1.5 rounded-lg hover:bg-white/15 active:scale-90 transition-all text-white/90 cursor-pointer"
              title={isFullscreen ? "خروج از تمام‌صفحه (F)" : "تمام‌صفحه (F)"}
            >
              {isFullscreen ? (
                <Minimize className="w-5 h-5" />
              ) : (
                <Maximize className="w-5 h-5" />
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// Named aliases for clean interoperability
export { VideoPlayer as GlassVideoPlayer };
export { VideoPlayer as SecureVideoPlayer };
export { VideoPlayer as HlsVideoPlayer };
export type GlassVideoPlayerProps = VideoPlayerProps;
export type SecureVideoPlayerProps = VideoPlayerProps;
export type HlsVideoPlayerProps = VideoPlayerProps;
