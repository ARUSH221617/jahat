import { NextRequest } from "next/server";
import { redis } from "@/lib/redis";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ runId: string }> }
) {
  const { runId } = await params;

  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      // 1. Send existing historical events first
      try {
        const pastEvents = await db.generationEvent.findMany({
          where: { runId },
          orderBy: { createdAt: "asc" },
          take: 50,
        });

        for (const ev of pastEvents) {
          const sseData = `data: ${JSON.stringify(ev)}\n\n`;
          controller.enqueue(encoder.encode(sseData));
        }
      } catch (err) {
        console.warn("[SSE] Error sending past events:", err);
      }

      // 2. Subscribe to live Redis channel if available
      let subscriber: ReturnType<typeof redis.duplicate> | null = null;

      try {
        if (redis.isOpen) {
          subscriber = redis.duplicate();
          subscriber.on("error", (err) => {
            console.warn("[Workflow Events Redis Error]:", err?.message || err);
          });
          await subscriber.connect();

          await subscriber.subscribe(`workflow:events:${runId}`, (message) => {
            try {
              controller.enqueue(encoder.encode(`data: ${message}\n\n`));
            } catch (streamErr) {
              // Stream closed by client
            }
          });
        }
      } catch (redisErr) {
        console.warn("[SSE] Redis subscriber setup failed, streaming past events only:", redisErr);
      }

      // Heartbeat ping every 15s to keep connection alive
      const pingInterval = setInterval(() => {
        try {
          controller.enqueue(encoder.encode(`: ping\n\n`));
        } catch (e) {
          clearInterval(pingInterval);
        }
      }, 15000);

      // Clean up on disconnect
      request.signal.addEventListener("abort", async () => {
        clearInterval(pingInterval);
        if (subscriber && subscriber.isOpen) {
          try {
            await subscriber.unsubscribe(`workflow:events:${runId}`);
            await subscriber.quit();
          } catch (e) {}
        }
        try {
          controller.close();
        } catch (e) {}
      });
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}
