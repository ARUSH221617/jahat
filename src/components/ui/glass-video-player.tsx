"use client";

import React, { useState, useRef, useEffect } from "react";
import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
  Settings,
  Maximize,
  Minimize,
  ChevronLeft,
} from "lucide-react";

export interface GlassVideoPlayerProps {
  src?: string;
  poster?: string;
  title?: string;
  currentChapterTitle?: string;
  className?: string;
}

export function GlassVideoPlayer({
  src = "https://www.w3schools.com/html/mov_bbb.mp4",
  poster,
  title,
  currentChapterTitle = "سطوح متفاوت استفاده از گیت",
  className = "",
}: GlassVideoPlayerProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const progressRef = useRef<HTMLDivElement>(null);

  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(0.8);
  const [isMuted, setIsMuted] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showControls, setShowControls] = useState(true);
  const [playbackSpeed, setPlaybackSpeed] = useState(1);
  const [showSettings, setShowSettings] = useState(false);
  const [isHoveringProgress, setIsHoveringProgress] = useState(false);
  const [isScrubbing, setIsScrubbing] = useState(false);

  const hideTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  const handleMouseMove = () => {
    setShowControls(true);
    if (hideTimeoutRef.current) clearTimeout(hideTimeoutRef.current);
    if (isPlaying) {
      hideTimeoutRef.current = setTimeout(() => {
        if (!showSettings) setShowControls(false);
      }, 3500);
    }
  };

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    const handleTimeUpdate = () => setCurrentTime(video.currentTime);
    const handleLoadedMetadata = () => setDuration(video.duration || 0);
    const handleEnded = () => setIsPlaying(false);

    video.addEventListener("timeupdate", handleTimeUpdate);
    video.addEventListener("loadedmetadata", handleLoadedMetadata);
    video.addEventListener("ended", handleEnded);

    return () => {
      video.removeEventListener("timeupdate", handleTimeUpdate);
      video.removeEventListener("loadedmetadata", handleLoadedMetadata);
      video.removeEventListener("ended", handleEnded);
    };
  }, []);

  useEffect(() => {
    if (!isScrubbing) return;
    const handleUp = () => setIsScrubbing(false);
    const handleMove = (e: MouseEvent) => {
      if (!progressRef.current || !duration) return;
      const rect = progressRef.current.getBoundingClientRect();
      const pos = Math.max(
        0,
        Math.min((e.clientX - rect.left) / rect.width, 1),
      );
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

  const togglePlay = () => {
    if (!videoRef.current) return;
    if (isPlaying) {
      videoRef.current.pause();
      setIsPlaying(false);
    } else {
      videoRef.current.play();
      setIsPlaying(true);
    }
  };

  const handleSeek = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!videoRef.current || !duration) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const pos = (e.clientX - rect.left) / rect.width;
    const seekTime = Math.max(0, Math.min(pos * duration, duration));
    videoRef.current.currentTime = seekTime;
    setCurrentTime(seekTime);
  };

  const skipTime = (seconds: number) => {
    if (!videoRef.current) return;
    videoRef.current.currentTime = Math.max(
      0,
      Math.min(videoRef.current.currentTime + seconds, duration),
    );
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

  const toggleFullscreen = () => {
    if (!containerRef.current) return;
    if (!document.fullscreenElement) {
      containerRef.current
        .requestFullscreen()
        .catch((err) => console.error(err));
      setIsFullscreen(true);
    } else {
      document.exitFullscreen().catch((err) => console.error(err));
      setIsFullscreen(false);
    }
  };

  const formatTime = (seconds: number) => {
    if (isNaN(seconds)) return "0:00";
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return mins + ":" + (secs < 10 ? "0" : "") + secs;
  };

  const progressPercent = duration > 0 ? (currentTime / duration) * 100 : 0;

  return (
    <div
      ref={containerRef}
      onMouseMove={handleMouseMove}
      onMouseLeave={() => isPlaying && setShowControls(false)}
      className={
        "relative w-full aspect-video rounded-xl overflow-hidden bg-black shadow-2xl group select-none font-sans " +
        className
      }
      dir="ltr"
    >
      <video
        ref={videoRef}
        src={src}
        poster={poster}
        onClick={togglePlay}
        className="w-full h-full object-cover cursor-pointer"
        playsInline
      />

      {!isPlaying && (
        <div
          onClick={togglePlay}
          className="absolute inset-0 flex items-center justify-center bg-black/30 backdrop-blur-[2px] transition-all cursor-pointer z-10"
        >
          <div className="w-20 h-20 rounded-full bg-white/10 backdrop-blur-xl border border-white/20 flex items-center justify-center text-white shadow-2xl hover:scale-110 hover:bg-white/20 transition-all">
            <Play className="w-8 h-8 fill-white translate-x-0.5" />
          </div>
        </div>
      )}

      {/* YouTube-style bottom controls */}
      <div
        className={
          "absolute inset-x-0 bottom-0 transition-all duration-300 z-20 flex flex-col bg-linear-to-t from-black/90 via-black/60 to-transparent pt-16 " +
          (showControls
            ? "opacity-100 translate-y-0"
            : "opacity-0 translate-y-2 pointer-events-none")
        }
      >
        {/* Progress bar — full width, YouTube style */}
        <div
          ref={progressRef}
          onClick={handleSeek}
          onMouseDown={() => setIsScrubbing(true)}
          onMouseEnter={() => setIsHoveringProgress(true)}
          onMouseLeave={() => setIsHoveringProgress(false)}
          className="relative w-full cursor-pointer"
          style={{ paddingTop: 8 }}
        >
          {/* Track */}
          <div
            className="w-full relative transition-[height] duration-150 ease-out"
            style={{ height: isHoveringProgress || isScrubbing ? 5 : 3 }}
          >
            <div className="absolute inset-0 bg-white/20" />
            <div
              className="absolute inset-y-0 left-0 bg-red-600"
              style={{ width: progressPercent + "%" }}
            />
          </div>

          {/* Scrubber dot */}
          <div
            className="absolute bg-red-600 rounded-full transition-transform duration-100"
            style={{
              width: 13,
              height: 13,
              left: "calc(" + progressPercent + "% - 6.5px)",
              top: "50%",
              marginTop: isHoveringProgress || isScrubbing ? -2 : -1,
              transform: isHoveringProgress || isScrubbing ? "scale(1)" : "scale(0)",
            }}
          />
        </div>


        {/* Controls row */}
        <div className="flex items-center justify-between px-3 py-1.5 text-white">
          {/* Left controls */}
          <div className="flex items-center gap-1 md:gap-1.5">
            {/* Play / Pause */}
            <button
              onClick={togglePlay}
              className="p-1.5 rounded-sm hover:bg-white/10 active:scale-95 transition-all"
              title={
                isPlaying ? "توقف" : "پخش"
              }
            >
              {isPlaying ? (
                <Pause className="w-6 h-6 fill-current" />
              ) : (
                <Play className="w-6 h-6 fill-current" />
              )}
            </button>

            {/* Skip back */}
            <button
              onClick={() => skipTime(-10)}
              className="p-1.5 rounded-sm hover:bg-white/10 active:scale-95 transition-all text-white/90"
              title="۱۰ ثانیه قبل"
            >
              <SkipBack className="w-5 h-5 fill-current" />
            </button>

            {/* Skip forward */}
            <button
              onClick={() => skipTime(10)}
              className="p-1.5 rounded-sm hover:bg-white/10 active:scale-95 transition-all text-white/90"
              title="۱۰ ثانیه بعد"
            >
              <SkipForward className="w-5 h-5 fill-current" />
            </button>

            {/* Volume */}
            <div className="flex items-center gap-0.5 group/vol">
              <button
                onClick={toggleMute}
                className="p-1.5 rounded-sm hover:bg-white/10 active:scale-95 transition-all text-white/90"
              >
                {isMuted || volume === 0 ? (
                  <VolumeX className="w-5 h-5" />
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
                className="w-0 group-hover/vol:w-14 md:group-hover/vol:w-16 transition-all duration-200 h-1 bg-white/30 rounded appearance-none cursor-pointer accent-white [&::-webkit-slider-thumb]:opacity-0 [&::-webkit-slider-thumb]:transition-opacity group-hover/vol:[&::-webkit-slider-thumb]:opacity-100 [&::-moz-range-thumb]:opacity-0 [&::-moz-range-thumb]:transition-opacity group-hover/vol:[&::-moz-range-thumb]:opacity-100"
              />
            </div>

            {/* Time */}
            <div className="text-xs md:text-[13px] text-white/90 px-1.5 tabular-nums whitespace-nowrap">
              {formatTime(currentTime)}
              <span className="text-white/50 mx-1">/</span>
              <span className="text-white/50">{formatTime(duration)}</span>
            </div>

            {/* Chapter title (YouTube shows it after time) */}
            <div
              className="hidden md:flex items-center gap-1.5 text-xs text-white/70 hover:text-white cursor-pointer transition-colors truncate max-w-xs"
              dir="rtl"
            >
              <span className="mx-1 text-white/30">•</span>
              <span className="truncate">{currentChapterTitle}</span>
            </div>
          </div>

          {/* Right controls */}
          <div className="flex items-center gap-0.5 md:gap-1 shrink-0">
            {/* Settings */}
            <div className="relative">
              <button
                onClick={() => setShowSettings(!showSettings)}
                className={
                  "p-1.5 rounded-sm hover:bg-white/10 active:scale-95 transition-all " +
                  (showSettings ? "text-white" : "text-white/90")
                }
                title="تنظیمات"
              >
                <Settings className="w-5 h-5" />
              </button>

              {showSettings && (
                <div
                  className="absolute bottom-11 right-0 w-44 rounded-xl bg-zinc-900/95 border border-white/10 p-1.5 shadow-2xl z-30 text-xs text-white space-y-0.5"
                  dir="rtl"
                >
                  <div className="px-2 py-1 text-white/50 text-[10px] font-bold">
                    سرعت پخش
                  </div>
                  {[0.75, 1, 1.25, 1.5, 2].map((speed) => (
                    <button
                      key={speed}
                      onClick={() => {
                        setPlaybackSpeed(speed);
                        if (videoRef.current)
                          videoRef.current.playbackRate = speed;
                        setShowSettings(false);
                      }}
                      className={
                        "w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg transition-all " +
                        (playbackSpeed === speed
                          ? "bg-white/10 text-white font-bold"
                          : "hover:bg-white/10 text-white/80")
                      }
                    >
                      <span>
                        {speed === 1
                          ? "عادی (1x)"
                          : speed + "x"}
                      </span>
                      {playbackSpeed === speed && (
                        <span className="w-1.5 h-1.5 rounded-full bg-white" />
                      )}
                    </button>
                  ))}
                </div>
              )}
            </div>


            {/* Fullscreen */}
            <button
              onClick={toggleFullscreen}
              className="p-1.5 rounded-sm hover:bg-white/10 active:scale-95 transition-all text-white/90"
              title={
                isFullscreen
                  ? "خروج از تمام‌صفحه"
                  : "تمام‌صفحه"
              }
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
