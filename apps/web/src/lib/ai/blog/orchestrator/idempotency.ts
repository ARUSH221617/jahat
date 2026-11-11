import { db } from "@/lib/db";
import { startStep, completeStep, completeStepForReview, failStep, HumanTouchPauseSignal } from "./run-manager";
import { WorkflowContext } from "./context";

export interface StepExecutionOptions<TInput, TOutput> {
  runId: string;
  stepKey: string;
  input: TInput;
  fn: (context: WorkflowContext, input: TInput) => Promise<{
    output: TOutput;
    metrics?: {
      model?: string;
      promptPresetId?: string;
      promptVersion?: number;
      inputTokens?: number;
      outputTokens?: number;
      cost?: number;
    };
  }>;
  signal?: AbortSignal;
  forceRerun?: boolean;
}

/**
 * Executes a workflow step with full durability and idempotency (PRD §10, §11).
 * If the step has already SUCCEEDED in this run, it reuses the persisted output instead of re-executing.
 * If humanTouch is enabled, it pauses after completion with WAITING_REVIEW.
 */
export async function executeWorkflowStep<TInput, TOutput>(
  options: StepExecutionOptions<TInput, TOutput>
): Promise<TOutput> {
  const { runId, stepKey, input, fn, signal, forceRerun } = options;

  // 1. Check if step already completed or is waiting for review in this run
  if (!forceRerun) {
    const existing = await db.generationStep.findUnique({
      where: {
        runId_key: {
          runId,
          key: stepKey,
        },
      },
    });

    if (existing && existing.status === "SUCCEEDED" && existing.output !== null) {
      console.log(`[Idempotency] Step ${stepKey} in run ${runId} was already completed. Reusing output.`);
      return existing.output as unknown as TOutput;
    }

    if (existing && existing.status === "WAITING_REVIEW" && existing.output !== null) {
      console.log(`[HumanTouch] Step ${stepKey} in run ${runId} is currently waiting for admin review.`);
      throw new HumanTouchPauseSignal(stepKey, existing.output);
    }
  }

  // 2. Inspect if Human-Touch is active for this run
  const runRecord = await db.generationRun.findUnique({
    where: { id: runId },
    select: { metadata: true },
  });
  const isHumanTouch = (runRecord?.metadata as any)?.humanTouch === true;

  // 3. Start step with input logging
  await startStep(runId, stepKey, undefined, input);

  const context = new WorkflowContext({ runId, stepKey, signal });

  try {
    const result = await fn(context, input);

    if (isHumanTouch) {
      await completeStepForReview(runId, stepKey, result.output, result.metrics);
      throw new HumanTouchPauseSignal(stepKey, result.output);
    }

    await completeStep(runId, stepKey, result.output, result.metrics);
    return result.output;
  } catch (error: any) {
    if (error instanceof HumanTouchPauseSignal || error?.name === "HumanTouchPauseSignal") {
      throw error;
    }

    const message = error?.message || "خطای ناشناخته در گام";
    const code = error?.code || "STEP_FAILED";
    await failStep(runId, stepKey, code, message);
    throw error;
  }
}

