"use client";

import Image from "next/image";
import { Pause, Play, RotateCcw } from "lucide-react";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import type { Rive } from "@rive-app/canvas-lite";

const motionKey = "hodhod-welcome-motion";

export function HodhodWelcome({ style }: { style?: CSSProperties }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [enabled, setEnabled] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [status, setStatus] = useState<"still" | "playing" | "ended" | "error">(
    "still",
  );

  useEffect(() => {
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => {
      let preference: string | null = null;
      try {
        preference = sessionStorage.getItem(motionKey);
      } catch {
        // Storage may be unavailable in embedded browsers.
      }
      setEnabled(preference === null ? !motion.matches : preference === "on");
    };
    sync();
    motion.addEventListener("change", sync);
    return () => motion.removeEventListener("change", sync);
  }, []);

  useEffect(() => {
    if (!enabled) return;
    let player: Rive | undefined;
    let disposed = false;
    const fail = () => {
      if (!disposed) setStatus("error");
    };

    async function play() {
      const { Rive, RuntimeLoader } = await import("@rive-app/canvas-lite");
      if (disposed || !canvas.current) return;
      RuntimeLoader.setWasmUrl(
        new URL("@rive-app/canvas-lite/rive.wasm", import.meta.url).href,
      );
      RuntimeLoader.setWasmFallbackUrl(null);
      player = new Rive({
        canvas: canvas.current,
        src: "/images/hodhod-welcome.riv",
        autoplay: true,
        onLoad: () => {
          if (!disposed) setStatus("playing");
        },
        onStop: () => {
          if (!disposed) setStatus("ended");
        },
        onLoadError: fail,
      });
    }

    void play().catch(fail);
    return () => {
      disposed = true;
      player?.cleanup();
    };
  }, [enabled, attempt]);

  const playing = enabled && status === "playing";
  const ready = enabled && (playing || status === "ended");
  const label = playing
    ? "توقف حرکت هدهد"
    : ready
      ? "پخش دوباره خوشامدگویی هدهد"
      : "پخش خوشامدگویی هدهد";

  function toggle() {
    try {
      sessionStorage.setItem(motionKey, playing ? "off" : "on");
    } catch {
      // The control still works for this visit.
    }
    setStatus("still");
    setEnabled(!playing);
    setAttempt((value) => value + 1);
  }

  return (
    <>
      <Image
        src="/images/hodhod-welcome-still.webp"
        alt="هدهد"
        width={420}
        height={420}
        style={{ ...style, visibility: ready ? "hidden" : "visible" }}
        unoptimized
        loading="eager"
      />
      <canvas
        ref={canvas}
        width={900}
        height={900}
        role="img"
        aria-label="هدهد در حال خوشامدگویی"
        style={{ ...style, visibility: ready ? "visible" : "hidden" }}
      />
      <button
        type="button"
        className="hodhod-playback"
        aria-label={label}
        title={label}
        onClick={toggle}
      >
        {playing ? <Pause /> : ready ? <RotateCcw /> : <Play />}
      </button>
    </>
  );
}
