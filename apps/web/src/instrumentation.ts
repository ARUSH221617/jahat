export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs" && process.env.NEXT_PHASE !== "phase-production-build") {
    // In production or default mode, transcoding runs in standalone server/transcoder-worker.
    // Transcoding worker is only started in-process if explicitly enabled for single-process local dev.
    if (process.env.ENABLE_INLINE_TRANSCODER === "true") {
      try {
        const transcoder = (await import("@/lib/services/video-transcoder")) as any;
        if (typeof transcoder.initVideoTranscodingWorker === "function") {
          transcoder.initVideoTranscodingWorker();
          console.log("🎬 Inline video transcoding BullMQ worker initialized.");
        }
      } catch (err) {
        console.error("Failed to initialize video transcoding worker:", err);
      }
    }

    try {
      const { initWorker } = await import("@/lib/queue/worker");
      initWorker();
      console.log("🔔 Notification BullMQ worker initialized.");
    } catch (err) {
      console.error("Failed to initialize notification worker:", err);
    }
  }
}
