import { db } from "@/lib/db";
import { startStep, completeStep, failStep } from "./run-manager";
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
 */
export async function executeWorkflowStep<TInput, TOutput>(
  options: StepExecutionOptions<TInput, TOutput>
): Promise<TOutput> {
  const { runId, stepKey, input, fn, signal, forceRerun } = options;

  // Check if step already completed in this run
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
  }

  // Start step with input logging
  await startStep(runId, stepKey, undefined, input);

  const context = new WorkflowContext({ runId, stepKey, signal });

  try {
    const result = await fn(context, input);
    await completeStep(runId, stepKey, result.output, result.metrics);
    return result.output;
  } catch (error: any) {
    const message = error?.message || "خطای ناشناخته در گام";
    const code = error?.code || "STEP_FAILED";
    await failStep(runId, stepKey, code, message);
    throw error;
  }
}
