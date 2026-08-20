import { NextRequest } from "next/server";
import { auth } from "@/lib/auth";
import { redis } from "@/lib/redis";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) {
    return new Response("Unauthorized", { status: 401 });
  }

  const userId = session.user.id;
  const responseStream = new TransformStream();
  const writer = responseStream.writable.getWriter();
  const encoder = new TextEncoder();

  // Create duplicate redis client connection for blocking pub/sub subscription
  const subscriber = redis.duplicate();
  subscriber.on("error", (err) => {
    console.warn("[Notifications Redis Error]:", err?.message || err);
  });
  await subscriber.connect();

  const channel = `user-notifications:${userId}`;

  const keepAliveInterval = setInterval(async () => {
    try {
      await writer.write(encoder.encode("event: ping\ndata: keep-alive\n\n"));
    } catch (err) {
      cleanup();
    }
  }, 20000);

  const cleanup = async () => {
    clearInterval(keepAliveInterval);
    try {
      await subscriber.unsubscribe(channel);
      await subscriber.quit();
    } catch (e) {}
    try {
      await writer.close();
    } catch (e) {}
  };

  await subscriber.subscribe(channel, async (message) => {
    try {
      await writer.write(
        encoder.encode(`event: notification\ndata: ${message}\n\n`)
      );
    } catch (err) {
      cleanup();
    }
  });

  req.signal.addEventListener("abort", () => {
    cleanup();
  });

  return new Response(responseStream.readable, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      "Connection": "keep-alive",
    },
  });
}
