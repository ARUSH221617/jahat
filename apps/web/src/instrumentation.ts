export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    try {
      const { initVideoTranscodingWorker } = await import("@/lib/services/video-transcoder");
      initVideoTranscodingWorker();
      console.log("🎬 Video transcoding BullMQ worker initialized.");
    } catch (err) {
      console.error("Failed to initialize video transcoding worker:", err);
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
