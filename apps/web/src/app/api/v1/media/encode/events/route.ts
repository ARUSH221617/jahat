import { NextRequest } from "next/server";
import { createClient } from "redis";
import { getRedisUrl } from "@/lib/redis";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const assetId = searchParams.get("assetId");

  if (!assetId) {
    return new Response(JSON.stringify({ error: "assetId is required" }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }

  const configuredRedisUrl = await getRedisUrl();
  const redisUrl = configuredRedisUrl || process.env.REDIS_URL || "redis://127.0.0.1:6379";
  const subClient = createClient({ url: redisUrl });
  subClient.on("error", (err) => {
    console.warn("[Media Encode SSE Redis Error]:", err?.message || err);
  });

  try {
    await subClient.connect();
  } catch (err) {
    console.error("Failed to connect Redis for SSE:", err);
    return new Response(JSON.stringify({ error: "Redis connection failed" }), {
      status: 503,
      headers: { "Content-Type": "application/json" },
    });
  }

  const channel = `media:transcode:${assetId}`;

  const stream = new ReadableStream({
    async start(controller) {
      const encoder = new TextEncoder();

      // Send initial heartbeat
      controller.enqueue(encoder.encode(`event: ping\ndata: {}\n\n`));

      const messageHandler = (message: string) => {
        try {
          controller.enqueue(encoder.encode(`data: ${message}\n\n`));
          const parsed = JSON.parse(message);
          if (parsed.status === "READY" || parsed.status === "FAILED") {
            setTimeout(async () => {
              try {
                await subClient.unsubscribe(channel);
                await subClient.disconnect();
                controller.close();
              } catch (_) {}
            }, 1000);
          }
        } catch (e) {
          controller.enqueue(encoder.encode(`data: ${message}\n\n`));
        }
      };

      try {
        await subClient.subscribe(channel, messageHandler);
      } catch (subErr) {
        console.error("Failed to subscribe to Redis channel:", subErr);
      }

      // Heartbeat interval to prevent proxy timeouts
      const keepAlive = setInterval(() => {
        try {
          controller.enqueue(encoder.encode(`event: ping\ndata: {}\n\n`));
        } catch (_) {
          clearInterval(keepAlive);
        }
      }, 15000);

      request.signal.addEventListener("abort", async () => {
        clearInterval(keepAlive);
        try {
          await subClient.unsubscribe(channel);
          await subClient.disconnect();
        } catch (_) {}
      });
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "Access-Control-Allow-Origin": "*",
    },
  });
}
