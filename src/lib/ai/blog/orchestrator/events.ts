import { db } from "@/lib/db";
import { redis } from "@/lib/redis";

export type EventType =
  | "RUN_STARTED"
  | "STEP_STARTED"
  | "STEP_PROGRESS"
  | "MODEL_SELECTED"
  | "MODEL_FALLBACK"
  | "RETRY_STARTED"
  | "STEP_COMPLETED"
  | "STEP_FAILED"
  | "BUDGET_WARNING"
  | "BUDGET_BLOCKED"
  | "RUN_COMPLETED"
  | "RUN_FAILED"
  | "RUN_CANCELLED";

export interface EmitEventParams {
  runId: string;
  stepKey?: string;
  type: EventType;
  message?: string;
  progress?: number;
  metadata?: Record<string, any>;
}

export async function emitWorkflowEvent(params: EmitEventParams) {
  try {
    const event = await db.generationEvent.create({
      data: {
        runId: params.runId,
        stepKey: params.stepKey,
        type: params.type,
        message: params.message,
        progress: params.progress,
        metadata: params.metadata ?? {},
      },
    });

    // Publish to Redis channel for live SSE streaming if available
    try {
      if (redis.isOpen) {
        await redis.publish(
          `workflow:events:${params.runId}`,
          JSON.stringify(event)
        );
      }
    } catch (redisErr) {
      // Non-blocking: SSE fallback to polling if Redis pub fails
      console.warn(`[WorkflowEvents] Redis publish failed:`, redisErr);
    }

    return event;
  } catch (error) {
    console.error(`[WorkflowEvents] Failed to emit event:`, error);
    return null;
  }
}
