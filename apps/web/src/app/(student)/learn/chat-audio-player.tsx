"use client";

import { AudioLines, Pause, Play } from "lucide-react";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from "react";

const DEFAULT_SAMPLES = [
  0.2, 0.4, 0.7, 0.5, 0.9, 0.6, 0.3, 0.8, 1.0, 0.7, 0.4, 0.6, 0.8, 0.5, 0.3,
  0.7, 0.9, 0.6, 0.4, 0.8, 0.5, 0.3, 0.6, 0.4, 0.25,
];

const BAR_COUNT = 28;
const AUDIO_PLAY_EVENT = "learn-chat-audio-play";

function buildSamples(seedKey: string): number[] {
  let hash = 2166136261;
  for (let i = 0; i < seedKey.length; i++) {
    hash ^= seedKey.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const bars: number[] = [];
  for (let i = 0; i < BAR_COUNT; i++) {
    const base = DEFAULT_SAMPLES[i % DEFAULT_SAMPLES.length];
    hash = Math.imul(hash ^ (i + 17), 16777619);
    const jitter = ((hash >>> 0) % 100) / 100;
    const blended = base * 0.65 + jitter * 0.35;
    bars.push(Math.max(0.18, Math.min(1, blended)));
  }
  return bars;
}

function formatClock(sec?: number | null) {
  if (!sec || !Number.isFinite(sec) || sec <= 0) return "00:00";
  const total = Math.round(sec);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export function ChatAudioPlayer({
  id,
  url,
  durationSec,
  isFromMe,
  fileName,
}: {
  id: string;
  url: string;
  durationSec?: number | null;
  isFromMe?: boolean;
  fileName?: string | null;
}) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const waveRef = useRef<HTMLDivElement | null>(null);
  const draggingRef = useRef(false);

  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [mediaDuration, setMediaDuration] = useState<number>(
    durationSec && durationSec > 0 ? durationSec : 0,
  );
  const [error, setError] = useState(false);

  const samples = useMemo(() => buildSamples(id || url), [id, url]);

  const effectiveDuration =
    mediaDuration > 0 && Number.isFinite(mediaDuration)
      ? mediaDuration
      : durationSec && durationSec > 0
        ? durationSec
        : 0;

  const progress =
    effectiveDuration > 0
      ? Math.max(0, Math.min(1, currentTime / effectiveDuration))
      : 0;

  // Pause this player if another voice message starts playing
  useEffect(() => {
    const onOtherPlay = (event: Event) => {
      const detail = (event as CustomEvent<string>).detail;
      if (detail !== id && audioRef.current && !audioRef.current.paused) {
        audioRef.current.pause();
      }
    };
    window.addEventListener(AUDIO_PLAY_EVENT, onOtherPlay);
    return () => {
      window.removeEventListener(AUDIO_PLAY_EVENT, onOtherPlay);
    };
  }, [id]);

  // Keep fallback duration synced if parent updates it
  useEffect(() => {
    if (durationSec && durationSec > 0 && mediaDuration <= 0) {
      setMediaDuration(durationSec);
    }
  }, [durationSec, mediaDuration]);

  const syncDuration = useCallback(
    (audio: HTMLAudioElement) => {
      if (Number.isFinite(audio.duration) && audio.duration > 0) {
        setMediaDuration(audio.duration);
      } else if (durationSec && durationSec > 0) {
        setMediaDuration(durationSec);
      }
    },
    [durationSec],
  );

  const togglePlay = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return;

    if (audio.paused) {
      if (error || audio.error) {
        setError(false);
        audio.load();
      }
      window.dispatchEvent(new CustomEvent(AUDIO_PLAY_EVENT, { detail: id }));
      audio.play().catch(() => {
        setIsPlaying(false);
        setError(true);
      });
    } else {
      audio.pause();
    }
  }, [error, id]);

  const seekByClientX = useCallback(
    (clientX: number) => {
      const wave = waveRef.current;
      const audio = audioRef.current;
      if (!wave || !audio) return;
      const rect = wave.getBoundingClientRect();
      if (rect.width <= 0) return;
      const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
      const target =
        Number.isFinite(audio.duration) && audio.duration > 0
          ? audio.duration
          : effectiveDuration;
      if (target > 0) {
        const nextTime = ratio * target;
        setCurrentTime(nextTime);
        try {
          audio.currentTime = nextTime;
        } catch {
          // Ignore seek errors on unbuffered streams
        }
      }
    },
    [effectiveDuration],
  );

  const handlePointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    draggingRef.current = true;
    event.currentTarget.setPointerCapture(event.pointerId);
    seekByClientX(event.clientX);
  };

  const handlePointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current) return;
    seekByClientX(event.clientX);
  };

  const handlePointerUp = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current) return;
    draggingRef.current = false;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  };

  const displayTime =
    isPlaying || currentTime > 0
      ? formatClock(currentTime)
      : formatClock(effectiveDuration);

  return (
    <div
      className="learn-chat-voice"
      data-own={isFromMe || undefined}
      dir="ltr"
    >
      <audio
        ref={audioRef}
        src={url}
        preload="metadata"
        onLoadedMetadata={(e) => syncDuration(e.currentTarget)}
        onDurationChange={(e) => syncDuration(e.currentTarget)}
        onTimeUpdate={(e) => {
          if (!draggingRef.current) {
            setCurrentTime(e.currentTarget.currentTime);
          }
        }}
        onPlay={() => {
          setIsPlaying(true);
          setError(false);
        }}
        onPause={() => setIsPlaying(false)}
        onEnded={() => {
          setIsPlaying(false);
          setCurrentTime(0);
        }}
        onError={() => {
          setIsPlaying(false);
          setError(true);
        }}
      />

      <button
        type="button"
        className="learn-chat-voice-btn"
        onClick={togglePlay}
        aria-label={
          isPlaying
            ? `توقف پخش ${fileName || "پیام صوتی"}`
            : `پخش ${fileName || "پیام صوتی"}`
        }
      >
        {isPlaying ? (
          <Pause size={18} fill="currentColor" aria-hidden />
        ) : (
          <Play
            size={18}
            fill="currentColor"
            className="learn-chat-voice-play-icon"
            aria-hidden
          />
        )}
      </button>

      <div className="learn-chat-voice-body">
        <div
          ref={waveRef}
          className="learn-chat-voice-wave"
          role="slider"
          tabIndex={0}
          aria-label="موقعیت پخش پیام صوتی"
          aria-valuemin={0}
          aria-valuemax={Math.round(effectiveDuration)}
          aria-valuenow={Math.round(currentTime)}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          onKeyDown={(e) => {
            const audio = audioRef.current;
            if (!audio || effectiveDuration <= 0) return;
            if (e.key === "ArrowRight") {
              const next = Math.min(effectiveDuration, currentTime + 2);
              audio.currentTime = next;
              setCurrentTime(next);
            } else if (e.key === "ArrowLeft") {
              const next = Math.max(0, currentTime - 2);
              audio.currentTime = next;
              setCurrentTime(next);
            }
          }}
        >
          {samples.map((amp, index) => {
            const ratio = index / samples.length;
            const played = ratio < progress;
            return (
              <span
                key={index}
                className="learn-chat-voice-bar"
                data-played={played || undefined}
                style={{ height: `${Math.round(amp * 100)}%` }}
              />
            );
          })}
        </div>

        <div className="learn-chat-voice-meta">
          <span className="learn-chat-voice-time" dir="ltr">
            {error ? "خطا در پخش" : displayTime}
          </span>
          <AudioLines size={13} aria-hidden />
        </div>
      </div>
    </div>
  );
}
