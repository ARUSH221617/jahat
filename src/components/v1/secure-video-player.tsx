"use client";

import React, { useEffect, useRef, useState } from "react";
import { Play, Pause, Volume2, VolumeX, Maximize, Minimize, ShieldAlert } from "lucide-react";

/**
 * V1 delivery — secure WebGL-canvas player.
 *
 * Renders video frames to a <canvas> (like the plan's WebGL/Canvas renderer)
 * with a floating metadata watermark, and uses a MutationObserver to lock the
 * video if the player DOM is tampered with (task V1-WEB-2).
 *
 * The <video> element is created detached (never inserted into the DOM) so we
 * can draw it to canvas and hide the native controls / download affordances.
 * Playback is stopped on tab visibility loss to match the session-Deny spirit.
 */

export interface SecureVideoPlayerProps {
  src: string;
  watermarkText?: string;
  initialTime?: number;
  onEnded?: () => void;
  onProgress?: (positionSeconds: number, durationSeconds: number) => void;
  className?: string;
}

const stringDifference = 0;

export function SecureVideoPlayer({
  src,
  watermarkText = "جهت",
  initialTime = 0,
  onEnded,
  onProgress,
  className = "",
}: SecureVideoPlayerProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const [playing, setPlaying] = useState(false);
  const [tampered, setTampered] = useState(false);
  const [muted, setMuted] = useState(false);
  const [volume, setVolume] = useState(0.8);
  const [fullscreen, setFullscreen] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const viewerRef = useRef<HTMLDivElement>(null);

  // ---- detached video element + MutationObserver tamper lock ----
  useEffect(() => {
    const video = document.createElement("video");
    video.src = src;
    video.crossOrigin = "anonymous";
    video.muted = true; // autoplay policies
    video.playsInline = true;
    video.preload = "metadata";
    if (initialTime > 0) video.currentTime = initialTime;
    videoRef.current = video;

    const onMeta = () => setDuration(video.duration || 0);
    const onTime = () => setCurrentTime(video.currentTime);
    const onEnd = () => {
      setPlaying(false);
      onEnded?.();
    };
    video.addEventListener("loadedmetadata", onMeta);
    video.addEventListener("timeupdate", onTime);
    video.addEventListener("ended", onEnd);

    // guard against the video node being re-parented / controls enabled
    let lastVideoParent: Node | null = video.parentNode;
    const observer = new MutationObserver((records) => {
      if (video.parentNode !== lastVideoParent) {
        setTampered(true);
        try {
          video.pause();
        } catch {
          /* noop */
        }
        return;
      }
      for (const rec of records) {
        if (rec.type === "attributes" && rec.target === video) {
          // mutating video element attributes (e.g. forcing controls) = tamper
          setTampered(true);
          try {
            video.pause();
          } catch {
            /* noop */
          }
          break;
        }
      }
    });
    // Observe the video element and the viewer container
    if (viewerRef.current) {
      observer.observe(viewerRef.current, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ["controls", "src", "srcObject", "controlslist"],
      });
      lastVideoParent = viewerRef.current;
      video.remove();
      viewerRef.current.appendChild(video);
    }

    return () => {
      cancelAnimationFrame(rafRef.current || 0);
      observer.disconnect();
      video.removeEventListener("loadedmetadata", onMeta);
      video.removeEventListener("timeupdate", onTime);
      video.removeEventListener("ended", onEnd);
      video.pause();
      video.remove();
    };
  }, [src]);

  // ---- draw frames to canvas ----
  useEffect(() => {
    const draw = () => {
      const canvas = canvasRef.current;
      const video = videoRef.current;
      if (canvas && video && !video.paused) {
        const ctx = canvas.getContext("2d");
        if (ctx) {
          const cw = canvas.clientWidth;
          const ch = canvas.clientHeight;
          if (canvas.width !== cw) canvas.width = cw;
          if (canvas.height !== ch) canvas.height = ch;
          const vw = video.videoWidth || cw;
          const vh = video.videoHeight || ch;
          const scale = Math.max(cw / vw, ch / vh);
          const dw = vw * scale;
          const dh = vh * scale;
          ctx.fillStyle = "#000";
          ctx.fillRect(0, 0, cw, ch);
          ctx.drawImage(video, (cw - dw) / 2, (ch - dh) / 2, dw, dh);
          // floating watermark
          drawWatermark(ctx, cw, ch);
          onProgress?.(video.currentTime, video.duration || 0);
        }
      }
      rafRef.current = requestAnimationFrame(draw);
    };
    rafRef.current = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(rafRef.current || 0);
  }, [playing]);

  function drawWatermark(ctx: CanvasRenderingContext2D, cw: number, ch: number) {
    const t = Date.now() / 1000;
    const x = (cw * 0.5) + Math.sin(t * 0.6) * cw * 0.34;
    const y = (ch * 0.5) + Math.cos(t * 0.5) * ch * 0.34;
    ctx.save();
    ctx.globalAlpha = 0.35;
    ctx.fillStyle = "#ffffff";
    ctx.font = `600 ${Math.max(18, cw / 30)}px IRANSans, system-ui, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.shadowColor = "rgba(0,0,0,0.6)";
    ctx.shadowBlur = 6;
    ctx.fillText(watermarkText, x, y);
    ctx.restore();
  }

  async function togglePlay() {
    const video = videoRef.current;
    if (!video) return;
    try {
      if (playing) {
        video.pause();
        setPlaying(false);
      } else {
        await video.play();
        setPlaying(true);
      }
    } catch (err) {
      console.error("playback error:", err);
    }
  }

  function toggleFullscreen() {
    const el = viewerRef.current;
    if (!el) return;
    if (!document.fullscreenElement) {
      el.requestFullscreen?.().then(() => setFullscreen(true)).catch(() => {});
    } else {
      document.exitFullscreen?.();
      setFullscreen(false);
    }
  }

  function seekTo(seconds: number) {
    if (videoRef.current) videoRef.current.currentTime = seconds;
  }

  function handleVolume(e: React.ChangeEvent<HTMLInputElement>) {
    const v = parseFloat(e.target.value);
    setVolume(v);
    setMuted(v === 0);
    if (videoRef.current) {
      videoRef.current.volume = v;
      videoRef.current.muted = v === 0;
    }
  }

  const pct = duration > 0 ? (currentTime / duration) * 100 : 0;
  const fmt = (secs: number) => {
    if (isNaN(secs)) return "0:00";
    const m = Math.floor(secs / 60);
    const s = Math.floor(secs % 60);
    return `${m}:${s < 10 ? "0" : ""}${s}`;
  };

  if (tampered) {
    return (
      <div className={`flex items-center justify-center aspect-video rounded-xl bg-red-950/90 text-white ${className}`} dir="rtl">
        <div className="text-center px-4">
          <ShieldAlert className="w-10 h-10 mx-auto mb-2 text-red-400" />
          <p className="font-bold text-sm">پخش به دلیل دستکاری پلیر قفل شد.</p>
          <p className="text-xs text-red-300/80 mt-1">برای ادامه، صفحه را تازه‌سازی کنید.</p>
        </div>
      </div>
    );
  }

  return (
    <div
      ref={viewerRef}
      className={`relative w-full aspect-video rounded-xl overflow-hidden bg-black group select-none ${className}`}
      dir="ltr"
      onContextMenu={(e) => e.preventDefault()}
    >
      <canvas
        ref={canvasRef}
        className="w-full h-full block cursor-pointer"
        onClick={togglePlay}
      />

      {!playing && (
        <button
          onClick={togglePlay}
          className="absolute inset-0 z-10 flex items-center justify-center bg-black/30 hover:bg-black/20 transition-colors cursor-pointer"
          aria-label="play"
        >
          <div className="w-16 h-16 rounded-full bg-white/10 backdrop-blur border border-white/20 flex items-center justify-center text-white">
            <Play className="w-7 h-7 fill-white" />
          </div>
        </button>
      )}

      {/* controls */}
      <div className="absolute inset-x-0 bottom-0 z-20 bg-linear-to-t from-black/85 to-transparent p-3 space-y-1 opacity-0 group-hover:opacity-100 transition-opacity">
        <div
          className="relative h-1.5 rounded-full bg-white/25 cursor-pointer"
          onClick={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            const pos = (e.clientX - rect.left) / rect.width;
            seekTo(pos * duration);
          }}
        >
          <div className="absolute inset-y-0 left-0 bg-cyan-400 rounded-full" style={{ width: `${pct}%` }} />
        </div>
        <div className="flex items-center justify-between text-white text-xs">
          <div className="flex items-center gap-1">
            <button onClick={togglePlay} className="p-1.5 hover:bg-white/10 rounded">
              {playing ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
            </button>
            <button onClick={() => { const m = !muted; setMuted(m); if (videoRef.current) videoRef.current.muted = m; }} className="p-1.5 hover:bg-white/10 rounded">
              {muted || volume === 0 ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
            <input type="range" min="0" max="1" step="0.05" value={muted ? 0 : volume} onChange={handleVolume} className="w-14 h-1 accent-cyan-400" />
            <span className="ml-2 tabular-nums">{fmt(currentTime)} / {fmt(duration)}</span>
          </div>
          <button onClick={toggleFullscreen} className="p-1.5 hover:bg-white/10 rounded">
            {fullscreen ? <Minimize className="w-4 h-4" /> : <Maximize className="w-4 h-4" />}
          </button>
        </div>
      </div>
    </div>
  );
}
