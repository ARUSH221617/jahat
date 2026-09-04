import { NextRequest, NextResponse } from "next/server";
import { redis } from "@/lib/redis";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ runId: string }> }
) {
  const { runId } = await params;

  // Validate run existence
  const initialRun = await db.generationRun.findUnique({
    where: { id: runId },
    include: {
      steps: {
        orderBy: { order: "asc" },
      },
    },
  });

  if (!initialRun) {
    return new NextResponse("Run not found", { status: 404 });
  }

  const encoder = new TextEncoder();
  const seenEventIds = new Set<string>();
  let lastStateSignature = `${initialRun.status}:${initialRun.currentStepKey}:${initialRun.progressPercent}:${initialRun.updatedAt?.getTime()}`;

  const stream = new ReadableStream({
    async start(controller) {
      const send = (data: any) => {
        try {
          const sseData = `data: ${JSON.stringify(data)}\n\n`;
          controller.enqueue(encoder.encode(sseData));
        } catch {
          // Stream closed or error
        }
      };

      // 1. Immediately send current Agent Snapshot to direct the admin where the agent is
      const currentActiveStep = initialRun.steps.find((s) => s.key === initialRun.currentStepKey) || null;
      send({
        type: "AGENT_STATE_SNAPSHOT",
        run: {
          id: initialRun.id,
          type: initialRun.type,
          triggerSource: initialRun.triggerSource,
          status: initialRun.status,
          currentStepKey: initialRun.currentStepKey,
          progressPercent: initialRun.progressPercent,
          topic: initialRun.topic,
          title: initialRun.title,
          inputTokens: initialRun.inputTokens,
          outputTokens: initialRun.outputTokens,
          totalCost: initialRun.totalCost,
          startedAt: initialRun.startedAt,
          completedAt: initialRun.completedAt,
        },
        currentStep: currentActiveStep,
        steps: initialRun.steps.map((s) => ({
          id: s.id,
          key: s.key,
          name: s.name,
          order: s.order,
          status: s.status,
          progressPercent: s.progressPercent,
          progressMessage: s.progressMessage,
          model: s.model,
          output: s.output,
          startedAt: s.startedAt,
          completedAt: s.completedAt,
        })),
        timestamp: new Date().toISOString(),
      });

      // 2. Stream historical events
      try {
        const pastEvents = await db.generationEvent.findMany({
          where: { runId },
          orderBy: { createdAt: "asc" },
          take: 100,
        });

        for (const ev of pastEvents) {
          seenEventIds.add(ev.id);
          send(ev);
        }
      } catch (err) {
        console.warn("[SSE] Error sending past events:", err);
      }

      // 3. Connect to live Redis pub/sub if available
      let subscriber: ReturnType<typeof redis.duplicate> | null = null;
      try {
        if (!redis.isOpen) {
          await redis.connect().catch((connectErr) => {
            console.warn("[SSE] Redis initial connect attempt:", connectErr?.message || connectErr);
          });
        }

        if (redis.isOpen) {
          subscriber = redis.duplicate();
          subscriber.on("error", (err) => {
            console.warn("[Workflow Events Redis Error]:", err?.message || err);
          });
          await subscriber.connect();

          await subscriber.subscribe(`workflow:events:${runId}`, (message) => {
            try {
              const parsed = JSON.parse(message);
              if (parsed?.id) seenEventIds.add(parsed.id);
              send(parsed);
            } catch {
              controller.enqueue(encoder.encode(`data: ${message}\n\n`));
            }
          });
        }
      } catch (redisErr) {
        console.warn("[SSE] Redis subscriber setup skipped or failed, fallback to DB polling:", redisErr);
      }

      // 4. Active Real-time DB Sync Loop (every 1500ms)
      // Guarantees real-time streaming even if Redis is bypassed or offline
      const syncInterval = setInterval(async () => {
        try {
          // A. Sync any new generationEvents
          const newEvents = await db.generationEvent.findMany({
            where: {
              runId,
              id: { notIn: Array.from(seenEventIds) },
            },
            orderBy: { createdAt: "asc" },
            take: 25,
          });

          for (const ev of newEvents) {
            seenEventIds.add(ev.id);
            send(ev);
          }

          // B. Sync Run & Agent State changes
          const updatedRun = await db.generationRun.findUnique({
            where: { id: runId },
            include: {
              steps: {
                orderBy: { order: "asc" },
              },
            },
          });

          if (updatedRun) {
            const signature = `${updatedRun.status}:${updatedRun.currentStepKey}:${updatedRun.progressPercent}:${updatedRun.updatedAt?.getTime()}`;
            if (signature !== lastStateSignature) {
              lastStateSignature = signature;
              const activeStep = updatedRun.steps.find((s) => s.key === updatedRun.currentStepKey) || null;
              send({
                type: "AGENT_STATE_SYNC",
                run: {
                  id: updatedRun.id,
                  type: updatedRun.type,
                  triggerSource: updatedRun.triggerSource,
                  status: updatedRun.status,
                  currentStepKey: updatedRun.currentStepKey,
                  progressPercent: updatedRun.progressPercent,
                  topic: updatedRun.topic,
                  title: updatedRun.title,
                  inputTokens: updatedRun.inputTokens,
                  outputTokens: updatedRun.outputTokens,
                  totalCost: updatedRun.totalCost,
                  startedAt: updatedRun.startedAt,
                  completedAt: updatedRun.completedAt,
                },
                currentStep: activeStep,
                steps: updatedRun.steps.map((s) => ({
                  id: s.id,
                  key: s.key,
                  name: s.name,
                  order: s.order,
                  status: s.status,
                  progressPercent: s.progressPercent,
                  progressMessage: s.progressMessage,
                  model: s.model,
                  output: s.output,
                  startedAt: s.startedAt,
                  completedAt: s.completedAt,
                })),
                timestamp: new Date().toISOString(),
              });
            }
          }
        } catch (pollErr) {
          // Ignore transient db errors in interval
        }
      }, 1500);

      // 5. Keep-Alive Heartbeat (every 10s)
      const pingInterval = setInterval(() => {
        try {
          controller.enqueue(encoder.encode(`: ping\n\n`));
        } catch {
          clearInterval(pingInterval);
        }
      }, 10000);

      // 6. Clean up on connection close/abort
      request.signal.addEventListener("abort", async () => {
        clearInterval(syncInterval);
        clearInterval(pingInterval);
        if (subscriber && subscriber.isOpen) {
          try {
            await subscriber.unsubscribe(`workflow:events:${runId}`);
            await subscriber.quit();
          } catch {}
        }
        try {
          controller.close();
        } catch {}
      });
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform, no-store, must-revalidate",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
