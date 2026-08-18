import { db } from "@/lib/db";
import { updateStepProgress } from "./run-manager";

export interface WorkflowContextOptions {
  runId: string;
  stepKey: string;
  signal?: AbortSignal;
}

export class WorkflowContext {
  public runId: string;
  public stepKey: string;
  public signal?: AbortSignal;

  constructor(options: WorkflowContextOptions) {
    this.runId = options.runId;
    this.stepKey = options.stepKey;
    this.signal = options.signal;
  }

  /**
   * Emits live fine-grained progress within this step
   */
  async emitProgress(progress: number, message: string): Promise<void> {
    if (this.signal?.aborted) {
      throw new Error(`عملیات در گام ${this.stepKey} لغو شد.`);
    }
    await updateStepProgress(this.runId, this.stepKey, progress, message);
  }

  /**
   * Retrieves previous output of another step in this run
   */
  async getPreviousOutput<T = any>(stepKey: string): Promise<T | null> {
    const step = await db.generationStep.findUnique({
      where: {
        runId_key: {
          runId: this.runId,
          key: stepKey,
        },
      },
    });

    if (!step || !step.output) return null;
    return step.output as unknown as T;
  }
}
