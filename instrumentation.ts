import { registerOTel } from "@vercel/otel";

export async function register() {
  registerOTel({ serviceName: "ai-chatbot" });

  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { initWorker } = await import("@/lib/queue/worker");
    initWorker();
  }
}
